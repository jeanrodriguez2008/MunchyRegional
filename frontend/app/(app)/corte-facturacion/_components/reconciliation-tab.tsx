'use client';

import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  ChevronDown,
  ChevronRight,
  Download,
  Info,
  PackageCheck,
  RefreshCw,
  Search,
  Wallet,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { EmptyState } from '@/components/empty-state';
import { KpiCard } from '@/components/kpi-card';
import { Pagination } from '@/components/pagination';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog } from '@/components/ui/dialog';
import { Input, Select } from '@/components/ui/field';
import { Table, TBody, TD, TH, THead, TR, TableWrap } from '@/components/ui/table';
import { ApiError } from '@/lib/api';
import { formatDate, formatMoney, formatNumber } from '@/lib/format';
import type { OcEstado, OcReconciliationRow } from '@/lib/types';
import { usePagination } from '@/lib/use-pagination';
import { cn } from '@/lib/utils';
import {
  getPendingBilling,
  getReconciliation,
  pendingBillingExportUrl,
} from '../_services/billing';

const ESTADO_OPTIONS: { value: string; label: string }[] = [
  { value: '', label: 'Todos los estados' },
  { value: 'CUADRADA', label: 'Cuadrada' },
  { value: 'PENDIENTE', label: 'Pendiente' },
  { value: 'EXCEDIDA', label: 'Excedida' },
  { value: 'SIN_VENTA', label: 'Sin venta' },
];
const SALES_PAGE_SIZE = 15;
const PENDING_PAGE_SIZE = 15;

const ESTADO_BADGE: Record<OcEstado, { variant: 'success' | 'warning' | 'danger' | 'neutral'; label: string }> = {
  CUADRADA: { variant: 'success', label: 'Cuadrada' },
  PENDIENTE: { variant: 'warning', label: 'Pendiente' },
  EXCEDIDA: { variant: 'danger', label: 'Excedida' },
  SIN_VENTA: { variant: 'neutral', label: 'Sin venta' },
};

export function ReconciliationTab() {
  const [search, setSearch] = useState('');
  const [estado, setEstado] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [expanded, setExpanded] = useState<string | null>(null);
  const [pendingOpen, setPendingOpen] = useState(false);
  const [pendingPage, setPendingPage] = useState(1);

  const query = useQuery({
    queryKey: ['reconciliation', search, estado, from, to],
    queryFn: () => getReconciliation({ oc: search, estado, from, to }),
  });

  const pendingQuery = useQuery({
    queryKey: ['reconciliation-pending', search, estado, from, to],
    queryFn: () => getPendingBilling({ oc: search, estado, from, to }),
    enabled: pendingOpen,
  });

  const data = query.data;
  const totals = data?.totals;
  const pending = pendingQuery.data;
  const pendingTotalPages = Math.max(
    1,
    Math.ceil((pending?.items.length ?? 0) / PENDING_PAGE_SIZE),
  );
  const currentPendingPage = Math.min(pendingPage, pendingTotalPages);
  const visiblePending = (pending?.items ?? []).slice(
    (currentPendingPage - 1) * PENDING_PAGE_SIZE,
    currentPendingPage * PENDING_PAGE_SIZE,
  );
  const exportUrl = pendingBillingExportUrl({ oc: search, estado, from, to });
  const rowsPagination = usePagination(data?.rows ?? []);
  const unassignedPagination = usePagination(data?.unassignedSales ?? []);

  useEffect(() => {
    if (pendingOpen) setPendingPage(1);
  }, [pendingOpen]);

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <KpiCard
          label="O/C en el corte"
          value={formatNumber(totals?.ocs ?? 0)}
          hint={`${formatNumber(totals?.cuadradas ?? 0)} cuadradas · ${formatNumber(
            totals?.pendientes ?? 0,
          )} pendientes · ${formatNumber(totals?.excedidas ?? 0)} excedidas`}
          icon={PackageCheck}
          tone="brand"
          accent
        />
        <KpiCard
          label="Entradas"
          value={formatNumber(totals?.entradas ?? 0)}
          hint="Unidades recibidas por O/C"
          icon={PackageCheck}
          tone="info"
        />
        <KpiCard
          label="Vendido"
          value={formatNumber(totals?.vendido ?? 0)}
          hint={`De ${formatNumber(totals?.entradas ?? 0)} entradas`}
          icon={Wallet}
          tone="violet"
        />
        <KpiCard
          label="Facturado por Munchy"
          value={formatNumber(totals?.facturado ?? 0)}
          hint={`${formatMoney(totals?.facturadoMonto ?? 0)} en facturas`}
          icon={Wallet}
          tone="success"
        />
        <KpiCard
          label="Estimado a facturar"
          value={formatMoney(totals?.estimatedAmount ?? 0)}
          hint={`Último precio activo por producto · ${formatNumber(
            totals?.unpricedSaldoUnits ?? 0,
          )} und sin precio`}
          icon={Wallet}
          tone="info"
        />
        <KpiCard
          label="Saldo por facturar"
          value={formatNumber(totals?.saldo ?? 0)}
          hint="Vendido − facturado (lo que falta facturar)"
          icon={AlertTriangle}
          tone={totals && totals.saldo > 0 ? 'danger' : 'success'}
          onClick={() => setPendingOpen(true)}
          actionLabel="Ver detalle y exportar"
        />
        <KpiCard
          label="Por vender"
          value={formatNumber(totals?.porVender ?? 0)}
          hint="Entradas − vendido (consignación pendiente)"
          icon={Info}
          tone="neutral"
        />
      </div>

      <Card>
        <CardHeader className="flex-col gap-3">
          <div className="flex w-full flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle>Conciliación por O/C</CardTitle>
              <CardDescription>
                saldo = vendido − facturado · por vender = entradas − vendido. Haz click en una
                O/C para ver productos, facturas y ventas asignadas.
              </CardDescription>
            </div>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void query.refetch()}
              disabled={query.isFetching}
            >
              <RefreshCw className={cn('h-3.5 w-3.5', query.isFetching && 'animate-spin')} />
              Actualizar
            </Button>
          </div>
          <div className="grid w-full gap-2 sm:grid-cols-[1fr_170px_130px_130px]">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-400" />
              <Input
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setExpanded(null);
                }}
                placeholder="Buscar O/C"
                className="h-9 pl-8 text-xs"
              />
            </div>
            <Select
              value={estado}
              onChange={(event) => {
                setEstado(event.target.value);
                setExpanded(null);
              }}
              className="h-9 text-xs"
              aria-label="Estado"
            >
              {ESTADO_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </Select>
            <Input
              type="date"
              value={from}
              onChange={(event) => {
                setFrom(event.target.value);
                setExpanded(null);
              }}
              className="h-9 text-xs"
              aria-label="Desde"
            />
            <Input
              type="date"
              value={to}
              onChange={(event) => {
                setTo(event.target.value);
                setExpanded(null);
              }}
              className="h-9 text-xs"
              aria-label="Hasta"
            />
          </div>
        </CardHeader>

        {query.isLoading ? (
          <div className="flex items-center justify-center gap-2 py-16 text-sm text-neutral-500">
            <RefreshCw className="h-4 w-4 animate-spin" /> Cargando conciliación…
          </div>
        ) : query.isError ? (
          <div className="px-5 py-10 text-center text-sm text-red-600">
            {query.error instanceof ApiError
              ? query.error.message
              : 'No se pudo cargar la conciliación.'}
          </div>
        ) : !data?.rows.length ? (
          <EmptyState
            icon={Info}
            title="Sin O/C para conciliar"
            description="Carga entradas con O/C y facturas de Munchy para ver el cruce."
          />
        ) : (
          <TableWrap className="rounded-none border-x-0">
            <Table>
              <THead>
                <TR>
                  <TH>O/C</TH>
                  <TH>Fecha</TH>
                  <TH className="text-right">Entradas</TH>
                  <TH className="text-right">Vendido</TH>
                  <TH className="text-right">Facturado</TH>
                  <TH className="text-right">Monto</TH>
                  <TH className="text-right">Estimado</TH>
                  <TH className="text-right">Saldo</TH>
                  <TH className="text-right">Por vender</TH>
                  <TH>Estado</TH>
                  <TH>Facturas</TH>
                </TR>
              </THead>
              <TBody>
                {rowsPagination.items.map((row) => {
                  const isOpen = expanded === row.oc;
                  return (
                    <RowGroup
                      key={row.oc}
                      row={row}
                      isOpen={isOpen}
                      onToggle={() => setExpanded(isOpen ? null : row.oc)}
                    />
                  );
                })}
              </TBody>
            </Table>
          </TableWrap>
        )}
        {data?.rows.length ? (
          <Pagination
            page={rowsPagination.page}
            totalPages={rowsPagination.totalPages}
            total={rowsPagination.total}
            onChange={rowsPagination.setPage}
          />
        ) : null}
      </Card>

      <Dialog
        open={pendingOpen}
        onClose={() => setPendingOpen(false)}
        title="Saldo por facturar"
        description="Desglose del saldo pendiente y su monto estimado usando el último precio unitario registrado en una factura activa de Munchy por producto."
        size="xl"
        footer={
          <>
            <Button variant="secondary" onClick={() => setPendingOpen(false)}>
              Cerrar
            </Button>
            <a href={pending?.items.length ? exportUrl : undefined} download>
              <Button variant="brand" disabled={!pending?.items.length}>
                <Download className="h-4 w-4" /> Exportar a Excel
              </Button>
            </a>
          </>
        }
      >
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <SummaryStat
              label="Unidades por facturar"
              value={`${formatNumber(pending?.totals.saldo ?? 0)} und`}
              highlight
            />
            <SummaryStat
              label="Monto estimado"
              value={formatMoney(pending?.totals.estimatedAmount ?? 0)}
              highlight
            />
            <SummaryStat
              label="Vendido"
              value={`${formatNumber(pending?.totals.vendido ?? 0)} und`}
            />
            <SummaryStat
              label="Facturado"
              value={`${formatNumber(pending?.totals.facturado ?? 0)} und`}
            />
            <SummaryStat
              label="O/C y productos"
              value={`${formatNumber(pending?.totals.ocs ?? 0)} O/C · ${formatNumber(
                pending?.totals.products ?? 0,
              )} prod.`}
            />
          </div>
          {pending && pending.totals.unpricedSaldoUnits > 0 ? (
            <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
              {formatNumber(pending.totals.unpricedSaldoUnits)} unidades pendientes no tienen un
              precio previo de Munchy; no están incluidas en el monto estimado.
            </p>
          ) : null}

          {pendingQuery.isLoading ? (
            <div className="flex items-center justify-center gap-2 py-12 text-sm text-neutral-500">
              <RefreshCw className="h-4 w-4 animate-spin" /> Cargando desglose…
            </div>
          ) : pendingQuery.isError ? (
            <div className="py-8 text-center text-sm text-red-600">
              {pendingQuery.error instanceof ApiError
                ? pendingQuery.error.message
                : 'No se pudo cargar el desglose del saldo.'}
            </div>
          ) : !pending?.items.length ? (
            <EmptyState
              icon={Info}
              title="Sin saldo por facturar"
              description="Con los filtros actuales, todas las unidades vendidas ya fueron facturadas por Munchy."
            />
          ) : (
            <>
              <div className="max-h-[50vh] overflow-auto rounded-xl border border-neutral-200">
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 z-10 bg-neutral-50">
                    <tr className="text-[10px] uppercase tracking-wide text-neutral-500">
                      <th className="px-3 py-2 font-semibold">O/C</th>
                      <th className="px-3 py-2 font-semibold">Fecha</th>
                      <th className="px-3 py-2 font-semibold">Producto</th>
                      <th className="px-3 py-2 text-right font-semibold">Vendido</th>
                      <th className="px-3 py-2 text-right font-semibold">Facturado</th>
                      <th className="px-3 py-2 text-right font-semibold">Saldo</th>
                      <th className="px-3 py-2 text-right font-semibold">Precio unit.</th>
                      <th className="px-3 py-2 text-right font-semibold">Estimado</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100">
                    {visiblePending.map((item) => (
                      <tr key={`${item.oc}-${item.productId}`} className="bg-white">
                        <td className="whitespace-nowrap px-3 py-2 font-mono font-semibold text-neutral-800">
                          {item.oc}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2 text-neutral-600">
                          {item.date ? formatDate(item.date) : '—'}
                        </td>
                        <td className="max-w-[320px] px-3 py-2">
                          <p className="truncate font-mono text-[10px] text-neutral-400">
                            {item.productCode}
                          </p>
                          <p className="truncate text-neutral-700">{item.productDescription}</p>
                        </td>
                        <td className="px-3 py-2 text-right font-mono">
                          {formatNumber(item.vendido)}
                        </td>
                        <td className="px-3 py-2 text-right font-mono">
                          {formatNumber(item.facturado)}
                        </td>
                        <td className="px-3 py-2 text-right font-mono font-semibold text-amber-600">
                          {formatNumber(item.saldo)}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2 text-right font-mono text-neutral-600">
                          {item.unitPrice === null ? 'Sin precio' : formatUnitPrice(item.unitPrice)}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2 text-right font-mono font-semibold text-emerald-700">
                          {item.estimatedAmount === null ? '—' : formatMoney(item.estimatedAmount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="border-t-2 border-amber-200 bg-amber-50">
                    <tr className="font-semibold text-neutral-800">
                      <td colSpan={3} className="px-3 py-2 text-right">
                        TOTALES
                      </td>
                      <td className="px-3 py-2 text-right font-mono">
                        {formatNumber(pending.totals.vendido)}
                      </td>
                      <td className="px-3 py-2 text-right font-mono">
                        {formatNumber(pending.totals.facturado)}
                      </td>
                      <td className="px-3 py-2 text-right font-mono text-amber-700">
                        {formatNumber(pending.totals.saldo)}
                      </td>
                      <td />
                      <td className="px-3 py-2 text-right font-mono text-emerald-700">
                        {formatMoney(pending.totals.estimatedAmount)}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
              {pendingTotalPages > 1 ? (
                <Pagination
                  page={currentPendingPage}
                  totalPages={pendingTotalPages}
                  total={pending.items.length}
                  onChange={setPendingPage}
                />
              ) : null}
              <p className="text-[11px] text-neutral-400">
                Precio unitario = monto ÷ unidades base de la factura activa más reciente de
                Munchy para cada producto. El estimado es saldo × precio unitario; no incluye
                unidades sin precio histórico.
              </p>
            </>
          )}
        </div>
      </Dialog>

      {data && data.unassignedSales.length > 0 ? (
        <Card className="border-amber-200 bg-amber-50/40">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-amber-800">
              <AlertTriangle className="h-4 w-4" />
              Ventas sin O/C
            </CardTitle>
            <CardDescription>
              Estas ventas no alcanzaron O/C con saldo disponible; quedan fuera del cruce hasta
              que se asignen o se reciban más unidades.
            </CardDescription>
          </CardHeader>
          <div className="flex flex-wrap gap-2 px-5 pb-5">
            {unassignedPagination.items.map((sale) => (
              <Badge key={sale.saleId} variant="warning">
                {formatDate(sale.date)} · {sale.productCode || sale.productId} ·{' '}
                {formatNumber(sale.units)} unds
              </Badge>
            ))}
          </div>
          <Pagination
            page={unassignedPagination.page}
            totalPages={unassignedPagination.totalPages}
            total={unassignedPagination.total}
            onChange={unassignedPagination.setPage}
          />
        </Card>
      ) : null}

      {data && data.entriesWithoutOcUnits > 0 ? (
        <p className="flex items-center gap-2 text-xs text-neutral-500">
          <Info className="h-3.5 w-3.5" />
          {formatNumber(data.entriesWithoutOcUnits)} unidades entraron sin O/C y no participan en
          este cruce.
        </p>
      ) : null}
    </div>
  );
}

function RowGroup({
  row,
  isOpen,
  onToggle,
}: {
  row: OcReconciliationRow;
  isOpen: boolean;
  onToggle: () => void;
}) {
  const badge = ESTADO_BADGE[row.estado];
  const hasPricedPending = row.products.some(
    (product) => product.saldo > 0 && product.unitPrice !== null,
  );
  const [salesPage, setSalesPage] = useState(1);
  const salesTotalPages = Math.max(1, Math.ceil(row.sales.length / SALES_PAGE_SIZE));
  const visibleSales = row.sales.slice(
    (salesPage - 1) * SALES_PAGE_SIZE,
    salesPage * SALES_PAGE_SIZE,
  );
  const productsPagination = usePagination(row.products);
  const invoicesPagination = usePagination(row.invoices);

  useEffect(() => {
    setSalesPage(1);
  }, [isOpen, row.oc, row.sales.length]);

  return (
    <>
      <TR className="cursor-pointer" onClick={onToggle}>
        <TD className="whitespace-nowrap">
          <span className="flex items-center gap-1.5 font-mono text-xs font-semibold text-neutral-800">
            {isOpen ? (
              <ChevronDown className="h-3.5 w-3.5 text-neutral-400" />
            ) : (
              <ChevronRight className="h-3.5 w-3.5 text-neutral-400" />
            )}
            {row.oc}
          </span>
        </TD>
        <TD className="whitespace-nowrap text-xs">{formatDate(row.date)}</TD>
        <TD className="text-right font-mono text-xs">{formatNumber(row.entradas)}</TD>
        <TD className="text-right font-mono text-xs font-medium">{formatNumber(row.vendido)}</TD>
        <TD className="text-right font-mono text-xs">{formatNumber(row.facturado)}</TD>
        <TD className="text-right font-mono text-xs">{formatMoney(row.facturadoMonto)}</TD>
        <TD
          className="text-right font-mono text-xs text-emerald-700"
          title={
            row.unpricedSaldoUnits > 0
              ? `Estimado parcial: ${formatNumber(row.unpricedSaldoUnits)} unidades sin precio`
              : undefined
          }
        >
          {hasPricedPending
            ? formatMoney(row.estimatedAmount)
            : row.unpricedSaldoUnits > 0
              ? 'Sin precio'
              : formatMoney(0)}
          {row.unpricedSaldoUnits > 0 && row.estimatedAmount > 0 ? '*' : ''}
        </TD>
        <TD
          className={cn(
            'text-right font-mono text-xs font-semibold',
            row.saldo > 0 ? 'text-amber-600' : row.saldo < 0 ? 'text-red-600' : 'text-emerald-600',
          )}
        >
          {formatNumber(row.saldo)}
        </TD>
        <TD className="text-right font-mono text-xs text-neutral-500">
          {formatNumber(row.porVender)}
        </TD>
        <TD>
          <Badge variant={badge.variant}>{badge.label}</Badge>
        </TD>
        <TD className="max-w-[180px]">
          {row.invoices.length ? (
            <p className="truncate font-mono text-[11px] text-neutral-600">
              {row.invoices.map((invoice) => invoice.number).join(', ')}
            </p>
          ) : (
            <span className="text-xs text-neutral-400">—</span>
          )}
        </TD>
      </TR>
      {isOpen ? (
        <tr className="bg-neutral-50/60">
          <td colSpan={11} className="px-5 py-4">
            <div className="grid gap-4 lg:grid-cols-3">
              <DetailBlock title="Productos de la O/C">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="text-[10px] uppercase tracking-wide text-neutral-400">
                      <th className="pb-1 font-semibold">Producto</th>
                      <th className="pb-1 text-right font-semibold">Entradas</th>
                      <th className="pb-1 text-right font-semibold">Vendido</th>
                      <th className="pb-1 text-right font-semibold">Facturado</th>
                      <th className="pb-1 text-right font-semibold">Saldo</th>
                      <th className="pb-1 text-right font-semibold">Precio ref.</th>
                      <th className="pb-1 text-right font-semibold">Estimado</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100">
                    {productsPagination.items.map((product) => (
                      <tr key={product.productId}>
                        <td className="max-w-[160px] py-1.5">
                          <p className="truncate font-mono text-[10px] text-neutral-400">
                            {product.productCode}
                          </p>
                          <p className="truncate text-neutral-700">
                            {product.productDescription}
                          </p>
                        </td>
                        <td className="py-1.5 text-right font-mono">{formatNumber(product.entradas)}</td>
                        <td className="py-1.5 text-right font-mono">{formatNumber(product.vendido)}</td>
                        <td className="py-1.5 text-right font-mono">{formatNumber(product.facturado)}</td>
                        <td className="py-1.5 text-right font-mono font-semibold">
                          {formatNumber(product.saldo)}
                        </td>
                        <td className="whitespace-nowrap py-1.5 text-right font-mono">
                          {product.unitPrice === null ? '—' : formatUnitPrice(product.unitPrice)}
                        </td>
                        <td className="whitespace-nowrap py-1.5 text-right font-mono font-semibold">
                          {product.estimatedAmount === null
                            ? '—'
                            : formatMoney(product.estimatedAmount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <Pagination
                  page={productsPagination.page}
                  totalPages={productsPagination.totalPages}
                  total={productsPagination.total}
                  onChange={productsPagination.setPage}
                />
              </DetailBlock>

              <DetailBlock title="Facturas de Munchy que cubren la O/C">
                {row.invoices.length ? (
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="text-[10px] uppercase tracking-wide text-neutral-400">
                        <th className="pb-1 font-semibold">N° Factura</th>
                        <th className="pb-1 font-semibold">Fecha</th>
                        <th className="pb-1 text-right font-semibold">Unidades</th>
                        <th className="pb-1 text-right font-semibold">Monto</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-100">
                      {invoicesPagination.items.map((invoice) => (
                        <tr key={invoice.invoiceId}>
                          <td className="py-1.5 font-mono font-medium text-neutral-800">
                            {invoice.number}
                          </td>
                          <td className="py-1.5 text-neutral-600">{formatDate(invoice.date)}</td>
                          <td className="py-1.5 text-right font-mono">
                            {formatNumber(invoice.units)}
                          </td>
                          <td className="py-1.5 text-right font-mono">
                            {formatMoney(invoice.amount)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <p className="text-xs text-neutral-400">
                    Sin facturas: la O/C todavía no ha sido facturada.
                  </p>
                )}
                <Pagination
                  page={invoicesPagination.page}
                  totalPages={invoicesPagination.totalPages}
                  total={invoicesPagination.total}
                  onChange={invoicesPagination.setPage}
                />
              </DetailBlock>

              <DetailBlock title="Ventas asignadas a la O/C">
                {row.sales.length ? (
                  <>
                    <div className="max-h-[420px] overflow-auto">
                      <table className="min-w-[420px] w-full text-left text-xs">
                        <thead>
                          <tr className="text-[10px] uppercase tracking-wide text-neutral-400">
                            <th className="pb-1 font-semibold">Fecha</th>
                            <th className="pb-1 font-semibold">Producto</th>
                            <th className="pb-1 text-right font-semibold">Unidades</th>
                            <th className="pb-1 text-right font-semibold">Origen</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-neutral-100">
                          {visibleSales.map((sale) => (
                            <tr key={sale.saleId}>
                              <td className="py-1.5 text-neutral-600">{formatDate(sale.date)}</td>
                              <td className="max-w-[140px] py-1.5">
                                <p className="truncate font-mono text-[10px] text-neutral-400">
                                  {sale.productCode}
                                </p>
                                <p className="truncate text-neutral-700">
                                  {sale.productDescription}
                                </p>
                              </td>
                              <td className="py-1.5 text-right font-mono">
                                {formatNumber(sale.units)}
                              </td>
                              <td className="py-1.5 text-right">
                                <Badge variant={sale.source === 'MANUAL' ? 'brand' : 'neutral'}>
                                  {sale.source === 'MANUAL' ? 'Manual' : 'FIFO'}
                                </Badge>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    {salesTotalPages > 1 ? (
                      <Pagination
                        page={salesPage}
                        totalPages={salesTotalPages}
                        total={row.sales.length}
                        onChange={setSalesPage}
                      />
                    ) : null}
                  </>
                ) : (
                  <p className="text-xs text-neutral-400">Aún no se han vendido unidades de esta O/C.</p>
                )}
              </DetailBlock>
            </div>
          </td>
        </tr>
      ) : null}
    </>
  );
}

function SummaryStat({
  label,
  value,
  highlight,
}: {
  label: string;
  value: string;
  highlight?: boolean;
}) {
  return (
    <div
      className={cn(
        'rounded-xl border p-3',
        highlight ? 'border-amber-200 bg-amber-50/70' : 'border-neutral-200 bg-neutral-50/60',
      )}
    >
      <p className="text-[10px] font-semibold uppercase tracking-wide text-neutral-500">
        {label}
      </p>
      <p
        className={cn(
          'mt-1 text-lg font-semibold tracking-tight',
          highlight ? 'text-amber-700' : 'text-neutral-800',
        )}
      >
        {value}
      </p>
    </div>
  );
}

function DetailBlock({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-neutral-200 bg-white p-3">
      <p className="mb-2 text-[10px] font-semibold uppercase tracking-wide text-neutral-500">
        {title}
      </p>
      {children}
    </div>
  );
}

function formatUnitPrice(value: number): string {
  return new Intl.NumberFormat('es-VE', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 4,
  }).format(value);
}
