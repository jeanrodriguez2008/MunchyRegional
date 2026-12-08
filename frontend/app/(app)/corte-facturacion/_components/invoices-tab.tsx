'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Ban,
  Eye,
  FileX2,
  FileText,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { useAuth } from '@/components/auth/auth-provider';
import { EmptyState } from '@/components/empty-state';
import { PageHeader } from '@/components/page-header';
import { Pagination } from '@/components/pagination';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useConfirm } from '@/components/ui/confirm-provider';
import { Input } from '@/components/ui/field';
import { Table, TBody, TD, TH, THead, TR, TableWrap } from '@/components/ui/table';
import { ApiError } from '@/lib/api';
import { formatDate, formatMoney, formatNumber } from '@/lib/format';
import { canManageBilling } from '@/lib/roles';
import type { SupplierInvoice } from '@/lib/types';
import { cn } from '@/lib/utils';
import { SupplierInvoiceAnnulDialog } from './supplier-invoice-annul-dialog';
import { SupplierInvoiceDetailDialog } from './supplier-invoice-detail-dialog';
import { SupplierInvoiceFormDialog } from './supplier-invoice-form-dialog';
import {
  deleteSupplierInvoice,
  listSupplierInvoices,
} from '../_services/billing';

export function InvoicesTab() {
  const { user } = useAuth();
  const canManage = canManageBilling(user);
  const isWebmaster = user?.username === 'webmaster';
  const queryClient = useQueryClient();
  const confirm = useConfirm();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [creating, setCreating] = useState(false);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [annulling, setAnnulling] = useState<SupplierInvoice | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const listQuery = useQuery({
    queryKey: ['supplier-invoices', page, search, from, to],
    queryFn: () => listSupplierInvoices({ page, pageSize: 15, search, from, to }),
  });

  async function remove(invoice: SupplierInvoice) {
    const accepted = await confirm({
      title: 'Eliminar factura de Munchy',
      message: `Vas a eliminar la factura N° ${invoice.number} y todas sus líneas.`,
      detail:
        'Esta acción es exclusiva del webmaster y no se puede deshacer. Si necesitas conservar el historial, usa Anular.',
      confirmLabel: 'Eliminar factura',
      tone: 'danger',
      icon: Trash2,
    });
    if (!accepted) return;

    setDeletingId(invoice.id);
    try {
      await deleteSupplierInvoice(invoice.id);
      toast.success('Factura eliminada definitivamente.');
      await queryClient.invalidateQueries({ queryKey: ['supplier-invoices'] });
      await queryClient.invalidateQueries({
        queryKey: ['supplier-invoice', invoice.id],
      });
      await queryClient.invalidateQueries({ queryKey: ['reconciliation'] });
      await queryClient.invalidateQueries({
        queryKey: ['dashboard-Munchy-reconciliation'],
      });
      await queryClient.invalidateQueries({ queryKey: ['oc-options'] });
    } catch (error) {
      toast.error(
        error instanceof ApiError
          ? error.message
          : 'No se pudo eliminar la factura.',
      );
    } finally {
      setDeletingId(null);
    }
  }

  const lineTotals = (invoice: SupplierInvoice) => ({
    units: invoice.lines.reduce((sum, line) => sum + line.quantity, 0),
    amount: invoice.lines.reduce((sum, line) => sum + line.amount, 0),
  });

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Corte de facturación"
        title="Facturas de Munchy"
        description={
          canManage
            ? 'Captura cada factura con sus líneas por O/C, producto, unidades y monto. También puedes cargarla desde Excel.'
            : 'Consulta las facturas de Munchy registradas y sus líneas por O/C, producto, unidades y monto.'
        }
        icon={FileText}
        actions={canManage ? (
          <Button onClick={() => setCreating(true)}>
            <Plus className="h-4 w-4" /> Nueva factura
          </Button>
        ) : undefined}
      />

      <Card>
        <CardHeader className="flex-col gap-3">
          <div className="flex w-full flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle>Historial de facturas</CardTitle>
              <CardDescription>
                {formatNumber(listQuery.data?.total ?? 0)} facturas registradas.
              </CardDescription>
            </div>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void listQuery.refetch()}
              disabled={listQuery.isFetching}
            >
              <RefreshCw
                className={cn('h-3.5 w-3.5', listQuery.isFetching && 'animate-spin')}
              />
              Actualizar
            </Button>
          </div>
          <div className="grid w-full gap-2 sm:grid-cols-[1fr_130px_130px]">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-400" />
              <Input
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setPage(1);
                }}
                placeholder="Buscar número de factura u O/C"
                className="h-9 pl-8 text-xs"
              />
            </div>
            <Input
              type="date"
              value={from}
              onChange={(event) => {
                setFrom(event.target.value);
                setPage(1);
              }}
              className="h-9 text-xs"
              aria-label="Desde"
            />
            <Input
              type="date"
              value={to}
              onChange={(event) => {
                setTo(event.target.value);
                setPage(1);
              }}
              className="h-9 text-xs"
              aria-label="Hasta"
            />
          </div>
        </CardHeader>

        {listQuery.isLoading ? (
          <div className="flex items-center justify-center gap-2 py-16 text-sm text-neutral-500">
            <Loader2 className="h-4 w-4 animate-spin" /> Cargando facturas…
          </div>
        ) : listQuery.isError ? (
          <div className="px-5 py-10 text-center text-sm text-red-600">
            {listQuery.error instanceof ApiError
              ? listQuery.error.message
              : 'No se pudieron cargar las facturas.'}
          </div>
        ) : !listQuery.data?.items.length ? (
          <EmptyState
            icon={FileX2}
            title="Sin facturas de Munchy"
            description={
              canManage
                ? 'Registra la primera factura del corte o carga el archivo desde Excel.'
                : 'Aún no hay facturas de Munchy registradas.'
            }
          />
        ) : (
          <>
            <TableWrap className="rounded-none border-x-0">
              <Table>
                <THead>
                  <TR>
                    <TH>N° Factura</TH>
                    <TH>Fecha</TH>
                    <TH>Periodo</TH>
                    <TH className="text-right">Líneas</TH>
                    <TH className="text-right">Unidades</TH>
                    <TH className="text-right">Monto</TH>
                    <TH>Estado</TH>
                    <TH />
                  </TR>
                </THead>
                <TBody>
                  {listQuery.data.items.map((invoice) => {
                    const totals = lineTotals(invoice);
                    const annulled =
                      (invoice.status ?? '').trim().toUpperCase() === 'ANULADA';
                    return (
                      <TR
                        key={invoice.id}
                        className={
                          annulled
                            ? 'bg-accent-50/60 hover:bg-accent-50/80'
                            : undefined
                        }
                      >
                        <TD
                          className={cn(
                            'whitespace-nowrap font-mono text-xs font-semibold',
                            annulled ? 'text-accent-800' : 'text-neutral-800',
                          )}
                        >
                          {invoice.number}
                        </TD>
                        <TD className="whitespace-nowrap text-xs">
                          {formatDate(invoice.date)}
                        </TD>
                        <TD className="whitespace-nowrap text-xs text-neutral-500">
                          {invoice.periodFrom || invoice.periodTo
                            ? `${formatDate(invoice.periodFrom)} – ${formatDate(invoice.periodTo)}`
                            : '—'}
                        </TD>
                        <TD className="text-right font-mono text-xs">
                          {formatNumber(invoice.lines.length)}
                        </TD>
                        <TD className="text-right font-mono text-xs font-semibold">
                          {formatNumber(totals.units)}
                        </TD>
                        <TD className="text-right font-mono text-xs">
                          {formatMoney(totals.amount)}
                        </TD>
                        <TD>
                          <Badge variant={annulled ? 'danger' : 'success'}>
                            {annulled ? 'Anulada' : 'Activa'}
                          </Badge>
                          {annulled ? (
                            <p
                              className="mt-1 max-w-[190px] truncate text-[10px] text-accent-700"
                              title={invoice.annulReason ?? ''}
                            >
                              {invoice.annulReason
                                ? `Motivo: ${invoice.annulReason}`
                                : 'Sin motivo registrado'}
                            </p>
                          ) : null}
                        </TD>
                        <TD>
                          <div className="flex items-center justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => setDetailId(invoice.id)}
                              aria-label="Ver detalle"
                              title="Ver detalle"
                            >
                              <Eye className="h-3.5 w-3.5 text-neutral-400 hover:text-brand-600" />
                            </Button>
                            {canManage && !annulled ? (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => setAnnulling(invoice)}
                                aria-label={`Anular factura ${invoice.number}`}
                                title="Anular factura"
                                className="h-7 px-2 text-[11px] font-semibold text-neutral-500 hover:bg-accent-50 hover:text-accent-700"
                              >
                                <Ban className="h-3.5 w-3.5" /> Anular
                              </Button>
                            ) : null}
                            {isWebmaster ? (
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => void remove(invoice)}
                                disabled={deletingId === invoice.id}
                                aria-label={`Eliminar factura ${invoice.number}`}
                                title="Eliminar factura completa (solo webmaster)"
                              >
                                {deletingId === invoice.id ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                  <Trash2 className="h-3.5 w-3.5 text-neutral-400 hover:text-red-600" />
                                )}
                              </Button>
                            ) : null}
                          </div>
                        </TD>
                      </TR>
                    );
                  })}
                </TBody>
              </Table>
            </TableWrap>
            <Pagination
              page={listQuery.data.page}
              totalPages={listQuery.data.totalPages}
              total={listQuery.data.total}
              onChange={setPage}
            />
          </>
        )}
      </Card>

      {canManage ? (
        <>
          <SupplierInvoiceFormDialog open={creating} onClose={() => setCreating(false)} />
          <SupplierInvoiceAnnulDialog
            invoice={annulling}
            onClose={() => setAnnulling(null)}
          />
        </>
      ) : null}
      <SupplierInvoiceDetailDialog invoiceId={detailId} onClose={() => setDetailId(null)} />
    </div>
  );
}
