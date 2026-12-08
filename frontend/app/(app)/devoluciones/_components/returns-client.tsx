'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeftRight, ArrowRight, Loader2, RefreshCw, Trash2 } from 'lucide-react';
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
import type { ReturnLine } from '@/lib/types';
import { cn } from '@/lib/utils';
import { ReturnForm } from './return-form';
import { deleteReturn, deleteReturns, listReturns } from '../_services/returns';

const PAGE_SIZE = 15;

export function ReturnsClient() {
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

  const returnsQuery = useQuery({
    queryKey: ['returns', page, search, productId, from, to],
    queryFn: () => listReturns({ page, pageSize: PAGE_SIZE, search, productId, from, to }),
  });
  const visibleReturns = returnsQuery.data?.items ?? [];
  const allVisibleSelected =
    visibleReturns.length > 0 && visibleReturns.every((item) => selectedIds.includes(item.id));

  async function remove(item: ReturnLine) {
    const accepted = await confirm({
      title: 'Eliminar devolución',
      message: `Devolución de ${item.productDescription}`,
      detail:
        'Esta acción no se puede deshacer. Afectará el inventario y la conciliación del período.',
      confirmLabel: 'Eliminar devolución',
      tone: 'danger',
      icon: Trash2,
    });
    if (!accepted) return;
    setDeletingId(item.id);
    try {
      await deleteReturn(item.id);
      toast.success('Devolución eliminada.');
      setSelectedIds((current) => current.filter((id) => id !== item.id));
      setPage(1);
      await queryClient.invalidateQueries({ queryKey: ['returns'] });
      await queryClient.invalidateQueries({ queryKey: ['summary'] });
    } catch (error) {
      toast.error(
        error instanceof ApiError ? error.message : 'No se pudo eliminar la devolución.',
      );
    } finally {
      setDeletingId(null);
    }
  }

  async function removeSelected() {
    if (!selectedIds.length) return;
    const accepted = await confirm({
      title: 'Eliminar devoluciones seleccionadas',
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
      const result = await deleteReturns(selectedIds);
      toast.success(
        result.deleted === 1
          ? 'Se eliminó 1 devolución.'
          : `Se eliminaron ${formatNumber(result.deleted)} devoluciones.`,
      );
      setSelectedIds([]);
      setPage(1);
      await queryClient.invalidateQueries({ queryKey: ['returns'] });
      await queryClient.invalidateQueries({ queryKey: ['summary'] });
    } catch (error) {
      toast.error(
        error instanceof ApiError
          ? error.message
          : 'No se pudieron eliminar las devoluciones.',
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
        title="Devoluciones"
        description={
          canManage
            ? 'Retornos de Regional hacia Munchy (averías, producto no solicitado, etc.). En la conciliación restan del inventario, igual que en el Excel.'
            : 'Consulta las devoluciones de Regional registradas y su impacto en la conciliación.'
        }
        icon={ArrowLeftRight}
      />

      <div
        className={cn(
          'grid gap-4',
          canManage && 'xl:grid-cols-[380px_minmax(0,1fr)]',
        )}
      >
        {canManage ? <ReturnForm /> : null}

        <Card className="min-w-0">
          <CardHeader className="flex-col gap-3">
            <div className="flex w-full flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle>Historial de devoluciones</CardTitle>
                <CardDescription>
                  {formatNumber(returnsQuery.data?.total ?? 0)} movimientos registrados.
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
                  onClick={() => void returnsQuery.refetch()}
                  disabled={returnsQuery.isFetching}
                >
                  <RefreshCw
                    className={cn('h-3.5 w-3.5', returnsQuery.isFetching && 'animate-spin')}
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
              searchPlaceholder="Buscar producto, TRF, ruta o motivo"
              onSearchChange={(value) => updateFilter(setSearch, value)}
              onProductChange={(value) => updateFilter(setProductId, value)}
              onFromChange={(value) => updateFilter(setFrom, value)}
              onToChange={(value) => updateFilter(setTo, value)}
            />
          </CardHeader>

          {returnsQuery.isLoading ? (
            <div className="flex items-center justify-center gap-2 py-16 text-sm text-neutral-500">
              <Loader2 className="h-4 w-4 animate-spin" /> Cargando devoluciones…
            </div>
          ) : returnsQuery.isError ? (
            <div className="px-5 py-10 text-center text-sm text-red-600">
              {returnsQuery.error instanceof ApiError
                ? returnsQuery.error.message
                : 'No se pudieron cargar las devoluciones.'}
            </div>
          ) : !returnsQuery.data?.items.length ? (
            <EmptyState
              icon={ArrowLeftRight}
              title="Sin devoluciones registradas"
              description={
                canManage
                  ? 'Registra una devolución o carga el Excel de devoluciones para reflejar las bajas por avería.'
                  : 'Aún no hay devoluciones registradas.'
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
                                allVisibleSelected ? [] : visibleReturns.map((item) => item.id),
                              )
                            }
                            disabled={bulkDeleting || deletingId !== null}
                            aria-label="Seleccionar todas las devoluciones de esta página"
                            className="h-4 w-4 rounded border-neutral-300 text-brand-600"
                          />
                        </TH>
                      ) : null}
                      <TH>Fecha</TH>
                      <TH>Producto</TH>
                      <TH className="text-right">Cajas</TH>
                      <TH className="text-right">Mangas</TH>
                      <TH className="text-right">Total unds</TH>
                      <TH>Origen → destino</TH>
                      <TH>TRF / chofer</TH>
                      <TH>Motivo</TH>
                      {canManage ? <TH /> : null}
                    </TR>
                  </THead>
                  <TBody>
                    {returnsQuery.data.items.map((item) => (
                      <TR key={item.id}>
                        {canManage ? (
                          <TD>
                            <input
                              type="checkbox"
                              checked={selectedIds.includes(item.id)}
                              onChange={() =>
                                setSelectedIds((current) =>
                                  current.includes(item.id)
                                    ? current.filter((id) => id !== item.id)
                                    : [...current, item.id],
                                )
                              }
                              disabled={bulkDeleting || deletingId !== null}
                              aria-label={`Seleccionar devolución de ${item.productDescription}`}
                              className="h-4 w-4 rounded border-neutral-300 text-brand-600"
                            />
                          </TD>
                        ) : null}
                        <TD className="whitespace-nowrap text-xs">{formatDate(item.date)}</TD>
                        <TD className="max-w-[240px]">
                          <p className="font-mono text-[11px] text-neutral-500">
                            {item.productCode}
                          </p>
                          <p className="truncate text-xs font-medium text-neutral-800">
                            {item.productDescription}
                          </p>
                        </TD>
                        <TD className="whitespace-nowrap text-right">
                          <span className="font-mono text-xs">
                            {formatNumber(item.rawQuantity)}
                          </span>{' '}
                          <Badge variant="neutral">{item.unit}</Badge>
                        </TD>
                        <TD className="text-right font-mono text-xs">
                          {formatNumber(item.mangas)}
                        </TD>
                        <TD className="text-right font-mono text-xs font-semibold">
                          {formatNumber(item.quantity)}
                        </TD>
                        <TD className="whitespace-nowrap text-[11px]">
                          <span className="flex items-center gap-1 font-mono text-neutral-600">
                            {item.sourceWarehouseCode || '—'}
                            <ArrowRight className="h-3 w-3 text-neutral-400" />
                            {item.targetWarehouseCode || '—'}
                          </span>
                        </TD>
                        <TD className="max-w-[160px]">
                          <p className="font-mono text-[11px] text-neutral-600">
                            {item.transferNumber || '—'}
                          </p>
                          <p className="truncate text-[10px] text-neutral-400">
                            {item.driver || '—'}
                          </p>
                        </TD>
                        <TD className="max-w-[160px] truncate text-[11px] text-neutral-500">
                          {item.reason || '—'}
                        </TD>
                        {canManage ? (
                          <TD>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => void remove(item)}
                              disabled={bulkDeleting || deletingId === item.id}
                              aria-label="Eliminar devolución"
                            >
                              {deletingId === item.id ? (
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
                page={returnsQuery.data.page}
                totalPages={returnsQuery.data.totalPages}
                total={returnsQuery.data.total}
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
          <ImportPanel type="RETURNS" />
        </div>
      ) : null}
    </div>
  );
}
