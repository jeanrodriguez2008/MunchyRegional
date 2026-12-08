'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Loader2,
  ReceiptText,
  RefreshCw,
  Trash2,
  FileX2,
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
import type { Invoice } from '@/lib/types';
import { cn } from '@/lib/utils';
import { InvoiceForm } from './invoice-form';
import { deleteInvoice, deleteInvoices, listInvoices } from '../_services/invoices';

const PAGE_SIZE = 15;

export function InvoicesClient() {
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

  const invoicesQuery = useQuery({
    queryKey: ['invoices', page, search, productId, from, to],
    queryFn: () =>
      listInvoices({ page, pageSize: PAGE_SIZE, search, productId, from, to }),
  });
  const visibleInvoices = invoicesQuery.data?.items ?? [];
  const allVisibleSelected =
    visibleInvoices.length > 0 &&
    visibleInvoices.every((invoice) => selectedIds.includes(invoice.id));

  async function remove(invoice: Invoice) {
    const accepted = await confirm({
      title: 'Eliminar facturación',
      message: `${invoice.docNumber ? `Facturación ${invoice.docNumber} · ` : ''}${invoice.productDescription}`,
      detail:
        'Esta acción no se puede deshacer. Afectará el inventario y la conciliación del período.',
      confirmLabel: 'Eliminar facturación',
      tone: 'danger',
      icon: Trash2,
    });
    if (!accepted) return;
    setDeletingId(invoice.id);
    try {
      await deleteInvoice(invoice.id);
      toast.success('Salida eliminada.');
      setSelectedIds((current) => current.filter((id) => id !== invoice.id));
      setPage(1);
      await queryClient.invalidateQueries({ queryKey: ['invoices'] });
      await queryClient.invalidateQueries({ queryKey: ['summary'] });
    } catch (error) {
      toast.error(
        error instanceof ApiError ? error.message : 'No se pudo eliminar la salida.',
      );
    } finally {
      setDeletingId(null);
    }
  }

  async function removeSelected() {
    if (!selectedIds.length) return;
    const accepted = await confirm({
      title: 'Eliminar salidas seleccionadas',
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
      const result = await deleteInvoices(selectedIds);
      toast.success(
        result.deleted === 1
          ? 'Se eliminó 1 salida.'
          : `Se eliminaron ${formatNumber(result.deleted)} salidas.`,
      );
      setSelectedIds([]);
      setPage(1);
      await queryClient.invalidateQueries({ queryKey: ['invoices'] });
      await queryClient.invalidateQueries({ queryKey: ['summary'] });
    } catch (error) {
      toast.error(
        error instanceof ApiError ? error.message : 'No se pudieron eliminar las salidas.',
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
        title="Facturación Regional"
        description={
          canManage
            ? 'Consumo/facturación de Regional en mangas. Cada línea descuenta unidades del inventario en consignación.'
            : 'Consulta las mangas facturadas por Regional y su impacto en el inventario.'
        }
        icon={ReceiptText}
        actions={
          <Badge variant="info">
            Equivale a la hoja FACTURACIÓN del Excel
          </Badge>
        }
      />

      <div
        className={cn(
          'grid gap-4',
          canManage && 'xl:grid-cols-[380px_minmax(0,1fr)]',
        )}
      >
        {canManage ? <InvoiceForm /> : null}

        <Card className="min-w-0">
          <CardHeader className="flex-col gap-3">
            <div className="flex w-full flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle>Historial de facturación</CardTitle>
                <CardDescription>
                  {formatNumber(invoicesQuery.data?.total ?? 0)} líneas facturadas.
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
                  onClick={() => void invoicesQuery.refetch()}
                  disabled={invoicesQuery.isFetching}
                >
                  <RefreshCw
                    className={cn('h-3.5 w-3.5', invoicesQuery.isFetching && 'animate-spin')}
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
              searchPlaceholder="Buscar doc, TRF, ruta o producto"
              onSearchChange={(value) => updateFilter(setSearch, value)}
              onProductChange={(value) => updateFilter(setProductId, value)}
              onFromChange={(value) => updateFilter(setFrom, value)}
              onToChange={(value) => updateFilter(setTo, value)}
            />
          </CardHeader>

          {invoicesQuery.isLoading ? (
            <div className="flex items-center justify-center gap-2 py-16 text-sm text-neutral-500">
              <Loader2 className="h-4 w-4 animate-spin" /> Cargando salidas…
            </div>
          ) : invoicesQuery.isError ? (
            <div className="px-5 py-10 text-center text-sm text-red-600">
              {invoicesQuery.error instanceof ApiError
                ? invoicesQuery.error.message
                : 'No se pudieron cargar las salidas.'}
            </div>
          ) : !invoicesQuery.data?.items.length ? (
            <EmptyState
              icon={FileX2}
              title="Sin facturación registrada"
              description={
                canManage
                  ? 'Registra la primera factura o carga la hoja FACTURACIÓN del Excel para descontar inventario.'
                  : 'Aún no hay facturación registrada.'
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
                                allVisibleSelected
                                  ? []
                                  : visibleInvoices.map((invoice) => invoice.id),
                              )
                            }
                            disabled={bulkDeleting || deletingId !== null}
                            aria-label="Seleccionar todas las salidas de esta página"
                            className="h-4 w-4 rounded border-neutral-300 text-brand-600"
                          />
                        </TH>
                      ) : null}
                      <TH>Fecha</TH>
                      <TH>Producto</TH>
                      <TH className="text-right">Mangas</TH>
                      <TH className="text-right">Total unds</TH>
                      <TH>Documento / TRF</TH>
                      <TH>Ruta</TH>
                      <TH>Almacén</TH>
                      <TH>Estado</TH>
                      {canManage ? <TH /> : null}
                    </TR>
                  </THead>
                  <TBody>
                    {invoicesQuery.data.items.map((invoice) => (
                      <TR key={invoice.id}>
                        {canManage ? (
                          <TD>
                            <input
                              type="checkbox"
                              checked={selectedIds.includes(invoice.id)}
                              onChange={() =>
                                setSelectedIds((current) =>
                                  current.includes(invoice.id)
                                    ? current.filter((id) => id !== invoice.id)
                                    : [...current, invoice.id],
                                )
                              }
                              disabled={bulkDeleting || deletingId !== null}
                              aria-label={`Seleccionar salida de ${invoice.productDescription}`}
                              className="h-4 w-4 rounded border-neutral-300 text-brand-600"
                            />
                          </TD>
                        ) : null}
                        <TD className="whitespace-nowrap text-xs">{formatDate(invoice.date)}</TD>
                        <TD className="max-w-[260px]">
                          <p className="font-mono text-[11px] text-neutral-500">
                            {invoice.productCode}
                          </p>
                          <p className="truncate text-xs font-medium text-neutral-800">
                            {invoice.productDescription}
                          </p>
                        </TD>
                        <TD className="whitespace-nowrap text-right">
                          <span className="font-mono text-xs">
                            {formatNumber(invoice.quantity)}
                          </span>{' '}
                          <Badge variant="neutral">{invoice.unit}</Badge>
                        </TD>
                        <TD className="text-right font-mono text-xs font-semibold">
                          {formatNumber(invoice.totalUnits)}
                        </TD>
                        <TD className="max-w-[220px]">
                          <p className="truncate font-mono text-[10px] text-neutral-500">
                            {invoice.docNumber || '—'}
                          </p>
                          <p className="truncate font-mono text-[10px] text-neutral-400">
                            {invoice.transferNumber || '—'}
                          </p>
                        </TD>
                        <TD className="max-w-[120px] truncate font-mono text-[11px] text-neutral-500">
                          {invoice.route || '—'}
                        </TD>
                        <TD className="whitespace-nowrap font-mono text-[11px] text-neutral-500">
                          {invoice.warehouseCode || '—'}
                        </TD>
                        <TD>
                          <Badge
                            variant={
                              invoice.status === 'Anulado'
                                ? 'danger'
                                : invoice.status === 'Pendiente'
                                  ? 'warning'
                                  : 'success'
                            }
                          >
                            {invoice.status}
                          </Badge>
                        </TD>
                        {canManage ? (
                          <TD>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => void remove(invoice)}
                              disabled={bulkDeleting || deletingId === invoice.id}
                              aria-label="Eliminar salida"
                            >
                              {deletingId === invoice.id ? (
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
                page={invoicesQuery.data.page}
                totalPages={invoicesQuery.data.totalPages}
                total={invoicesQuery.data.total}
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
          <ImportPanel type="INVOICES" />
        </div>
      ) : null}
    </div>
  );
}
