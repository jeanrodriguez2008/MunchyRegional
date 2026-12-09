'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Loader2,
  Package,
  PackageOpen,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { useAuth } from '@/components/auth/auth-provider';
import { EmptyState } from '@/components/empty-state';
import { ImportPanel } from '@/components/import-panel';
import { PageHeader } from '@/components/page-header';
import { Pagination } from '@/components/pagination';
import { RecordFilterBar } from '@/components/record-filter-bar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useConfirm } from '@/components/ui/confirm-provider';
import { Table, TBody, TD, TH, THead, TR, TableWrap } from '@/components/ui/table';
import { ApiError } from '@/lib/api';
import { formatDate, formatNumber } from '@/lib/format';
import type { Entry } from '@/lib/types';
import { cn } from '@/lib/utils';
import { EntryForm } from './entry-form';
import { deleteEntries, deleteEntry, listEntries } from '../_services/entries';

const PAGE_SIZE = 15;

export function EntriesClient() {
  const { user } = useAuth();
  const canManage = user?.role === 'ADMIN';
  const queryClient = useQueryClient();
  const confirm = useConfirm();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [productId, setProductId] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [bulkDeleting, setBulkDeleting] = useState(false);

  const entriesQuery = useQuery({
    queryKey: ['entries', page, search, productId, from, to],
    queryFn: () => listEntries({ page, pageSize: PAGE_SIZE, search, productId, from, to }),
  });
  const visibleEntries = entriesQuery.data?.items ?? [];
  const allVisibleSelected =
    visibleEntries.length > 0 && visibleEntries.every((entry) => selectedIds.includes(entry.id));

  async function remove(entry: Entry) {
    const accepted = await confirm({
      title: 'Eliminar despacho',
      message: `Despacho del ${formatDate(entry.date)} · ${entry.productDescription}`,
      detail:
        'Esta acción no se puede deshacer. Afectará el inventario y la conciliación del período.',
      confirmLabel: 'Eliminar despacho',
      tone: 'danger',
      icon: Trash2,
    });
    if (!accepted) return;
    setDeletingId(entry.id);
    try {
      await deleteEntry(entry.id);
      toast.success('Despacho eliminado.');
      setSelectedIds((current) => current.filter((id) => id !== entry.id));
      setPage(1);
      await queryClient.invalidateQueries({ queryKey: ['entries'] });
      await queryClient.invalidateQueries({ queryKey: ['summary'] });
    } catch (error) {
      toast.error(
        error instanceof ApiError ? error.message : 'No se pudo eliminar el despacho.',
      );
    } finally {
      setDeletingId(null);
    }
  }

  async function removeSelected() {
    if (!selectedIds.length) return;
    const accepted = await confirm({
      title: 'Eliminar despachos seleccionados',
      message: `${formatNumber(selectedIds.length)} registro(s) seleccionado(s)`,
      detail:
        'Esta acción no se puede deshacer. Afectará el inventario y la conciliación del período.',
      confirmLabel: 'Eliminar seleccionados',
      tone: 'danger',
      icon: Trash2,
    });
    if (!accepted) return;

    setBulkDeleting(true);
    try {
      const result = await deleteEntries(selectedIds);
      toast.success(
        result.deleted === 1
          ? 'Se eliminó 1 despacho.'
          : `Se eliminaron ${formatNumber(result.deleted)} despachos.`,
      );
      setSelectedIds([]);
      setPage(1);
      await queryClient.invalidateQueries({ queryKey: ['entries'] });
      await queryClient.invalidateQueries({ queryKey: ['summary'] });
    } catch (error) {
      toast.error(
        error instanceof ApiError ? error.message : 'No se pudieron eliminar los despachos.',
      );
    } finally {
      setBulkDeleting(false);
    }
  }

  function updateFilter(setter: (value: string) => void, value: string) {
    setter(value);
    setPage(1);
    setSelectedIds([]);
  }

  return (
    <div>
      <PageHeader
        eyebrow="Operación"
        title="Despachos / Entradas"
        description={
          canManage
            ? 'Cajas despachadas de Munchy al depósito PT-REGIONA. Registra una a una o carga la hoja ENTRADAS del Excel.'
            : 'Consulta los despachos de Munchy registrados y su impacto en el inventario en consignación.'
        }
        icon={Package}
      />

      <div
        className={cn(
          'grid gap-4',
          canManage && 'xl:grid-cols-[380px_minmax(0,1fr)]',
        )}
      >
        {canManage ? <EntryForm /> : null}

        <Card className="min-w-0">
          <CardHeader className="flex-col gap-3">
            <div className="flex w-full flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle>Historial de despachos</CardTitle>
                <CardDescription>
                  {formatNumber(entriesQuery.data?.total ?? 0)} despachos registrados.
                </CardDescription>
              </div>
              <div className="flex items-center gap-2">
                {canManage && selectedIds.length > 0 ? (
                  <Button
                    variant="danger"
                    size="sm"
                    onClick={() => void removeSelected()}
                    disabled={bulkDeleting || deletingId !== null}
                  >
                    {bulkDeleting ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Trash2 className="h-3.5 w-3.5" />
                    )}
                    Eliminar seleccionadas ({selectedIds.length})
                  </Button>
                ) : null}
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => void entriesQuery.refetch()}
                  disabled={entriesQuery.isFetching}
                >
                  <RefreshCw
                    className={cn('h-3.5 w-3.5', entriesQuery.isFetching && 'animate-spin')}
                  />
                  Actualizar
                </Button>
              </div>
            </div>
            <RecordFilterBar
              search={search}
              productId={productId}
              from={from}
              to={to}
              searchPlaceholder="Buscar producto, O/C, doc, TRF o ruta"
              onSearchChange={(value) => updateFilter(setSearch, value)}
              onProductChange={(value) => updateFilter(setProductId, value)}
              onFromChange={(value) => updateFilter(setFrom, value)}
              onToChange={(value) => updateFilter(setTo, value)}
            />
          </CardHeader>

          {entriesQuery.isLoading ? (
            <div className="flex items-center justify-center gap-2 py-16 text-sm text-neutral-500">
              <Loader2 className="h-4 w-4 animate-spin" /> Cargando entradas…
            </div>
          ) : entriesQuery.isError ? (
            <div className="px-5 py-10 text-center text-sm text-red-600">
              {entriesQuery.error instanceof ApiError
                ? entriesQuery.error.message
                : 'No se pudieron cargar las entradas.'}
            </div>
          ) : !entriesQuery.data?.items.length ? (
            <EmptyState
              icon={PackageOpen}
              title="Sin entradas registradas"
              description={
                canManage
                  ? 'Registra el primer despacho con el formulario o descarga la plantilla y carga el Excel.'
                  : 'Aún no hay despachos registrados.'
              }
            />
          ) : (
            <>
              <TableWrap className="rounded-none border-x-0">
                <Table>
                  <THead>
                    <TR>
                      {canManage ? (
                        <TH>
                          <input
                            type="checkbox"
                            checked={allVisibleSelected}
                            onChange={() =>
                              setSelectedIds(
                                allVisibleSelected ? [] : visibleEntries.map((entry) => entry.id),
                              )
                            }
                            disabled={bulkDeleting || deletingId !== null}
                            aria-label="Seleccionar todas las entradas de esta página"
                            className="h-4 w-4 rounded border-neutral-300 text-brand-600"
                          />
                        </TH>
                      ) : null}
                      <TH>Fecha</TH>
                      <TH>O/C</TH>
                      <TH>Producto</TH>
                      <TH className="text-right">Cajas</TH>
                      <TH className="text-right">Mangas</TH>
                      <TH className="text-right">Total unds</TH>
                      <TH>Origen → destino</TH>
                      <TH>Ruta / Doc / TRF</TH>
                      <TH>Chofer</TH>
                      {canManage ? <TH /> : null}
                    </TR>
                  </THead>
                  <TBody>
                    {entriesQuery.data.items.map((entry) => (
                      <TR key={entry.id}>
                        {canManage ? (
                          <TD>
                            <input
                              type="checkbox"
                              checked={selectedIds.includes(entry.id)}
                              onChange={() =>
                                setSelectedIds((current) =>
                                  current.includes(entry.id)
                                    ? current.filter((id) => id !== entry.id)
                                    : [...current, entry.id],
                                )
                              }
                              disabled={bulkDeleting || deletingId !== null}
                              aria-label={`Seleccionar entrada de ${entry.productDescription}`}
                              className="h-4 w-4 rounded border-neutral-300 text-brand-600"
                            />
                          </TD>
                        ) : null}
                        <TD className="whitespace-nowrap text-xs">{formatDate(entry.date)}</TD>
                        <TD className="whitespace-nowrap font-mono text-[11px] text-neutral-600">
                          {entry.oc || '—'}
                        </TD>
                        <TD className="max-w-[300px]">
                          <p className="font-mono text-[11px] text-neutral-500">
                            {entry.productCode}
                          </p>
                          <p className="truncate text-xs font-medium text-neutral-800">
                            {entry.productDescription}
                          </p>
                        </TD>
                        <TD className="whitespace-nowrap text-right">
                          <span className="font-mono text-xs">
                            {formatNumber(entry.rawQuantity)}
                          </span>{' '}
                          <Badge variant="neutral">{entry.unit}</Badge>
                        </TD>
                        <TD className="text-right font-mono text-xs">
                          {formatNumber(entry.mangas)}
                        </TD>
                        <TD className="text-right font-mono text-xs font-semibold">
                          {formatNumber(entry.quantity)}
                        </TD>
                        <TD className="whitespace-nowrap text-[11px] text-neutral-500">
                          {entry.sourceWarehouseCode ?? '—'} → {entry.targetWarehouseCode ?? '—'}
                        </TD>
                        <TD className="max-w-[190px] text-[11px] text-neutral-500">
                          <p className="truncate">{entry.route || '—'}</p>
                          <p className="truncate font-mono text-[10px] text-neutral-400">
                            {entry.docNumber || '—'} / {entry.transferNumber || '—'}
                          </p>
                        </TD>
                        <TD className="max-w-[140px] truncate text-[11px] text-neutral-500">
                          {entry.driver || '—'}
                        </TD>
                        {canManage ? (
                          <TD>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => void remove(entry)}
                              disabled={bulkDeleting || deletingId === entry.id}
                              aria-label="Eliminar entrada"
                            >
                              {deletingId === entry.id ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Trash2 className="h-3.5 w-3.5 text-neutral-400 hover:text-red-600" />
                              )}
                            </Button>
                          </TD>
                        ) : null}
                      </TR>
                    ))}
                  </TBody>
                </Table>
              </TableWrap>
              <Pagination
                page={entriesQuery.data.page}
                totalPages={entriesQuery.data.totalPages}
                total={entriesQuery.data.total}
                onChange={(nextPage) => {
                  setSelectedIds([]);
                  setPage(nextPage);
                }}
              />
            </>
          )}
        </Card>
      </div>

      {canManage ? (
        <div className="mt-4">
          <ImportPanel type="ENTRIES" />
        </div>
      ) : null}
    </div>
  );
}
