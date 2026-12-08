'use client';

import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowLeftRight,
  ArrowRight,
  Boxes,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Package,
  ReceiptText,
  RefreshCw,
  Scale,
  Search,
  UploadCloud,
  Warehouse,
} from 'lucide-react';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { EmptyState } from '@/components/empty-state';
import { KpiCard } from '@/components/kpi-card';
import { PageHeader } from '@/components/page-header';
import { Pagination } from '@/components/pagination';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Select } from '@/components/ui/field';
import {
  Table,
  TBody,
  TD,
  TH,
  THead,
  TR,
  TableWrap,
} from '@/components/ui/table';
import { ApiError, api, apiUrl, buildQuery } from '@/lib/api';
import { formatDate, formatDecimal, formatNumber, formatSigned } from '@/lib/format';
import type {
  ImportBatch,
  OpeningStockSummary,
  StockCountSummary,
  SummaryResponse,
} from '@/lib/types';
import { usePagination } from '@/lib/use-pagination';
import { cn } from '@/lib/utils';

export function DashboardClient() {
  const [openingStockId, setOpeningStockId] = useState('');
  const [stockCountId, setStockCountId] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [search, setSearch] = useState('');
  const [onlyDifferences, setOnlyDifferences] = useState(false);

  const filters = { openingStockId, stockCountId, from, to };

  const summaryQuery = useQuery({
    queryKey: ['summary', openingStockId, stockCountId, from, to],
    queryFn: () => api.get<SummaryResponse>(`/summary${buildQuery(filters)}`),
  });

  const openingQuery = useQuery({
    queryKey: ['opening-stocks'],
    queryFn: () => api.get<OpeningStockSummary[]>('/opening-stocks'),
  });

  const stockCountsQuery = useQuery({
    queryKey: ['stock-counts'],
    queryFn: () => api.get<StockCountSummary[]>('/stock-counts'),
  });

  const importsQuery = useQuery({
    queryKey: ['imports', 'recent'],
    queryFn: () => api.get<ImportBatch[]>('/imports?limit=5'),
  });

  const summary = summaryQuery.data;
  const totals = summary?.totals;

  const rows = useMemo(() => {
    if (!summary) return [];
    const term = search.trim().toLowerCase();
    return summary.rows.filter((row) => {
      const matches =
        !term ||
        row.code.toLowerCase().includes(term) ||
        row.description.toLowerCase().includes(term);
      return matches && (!onlyDifferences || !row.conciliado);
    });
  }, [summary, search, onlyDifferences]);

  const pagination = usePagination(rows);
  const maxWarehouse = Math.max(1, ...(summary?.warehouses.map((item) => item.units) ?? [1]));

  return (
    <div>
      <PageHeader
        eyebrow="Panel de control"
        title="Resumen conciliado"
        description="Inventario inicial + despachos − devoluciones − facturación, comparado contra la toma física en PT-REGIONA."
        icon={Scale}
        actions={
          <>
            <Button
              variant="secondary"
              size="md"
              onClick={() => {
                void summaryQuery.refetch();
                void openingQuery.refetch();
                void stockCountsQuery.refetch();
                void importsQuery.refetch();
              }}
              disabled={summaryQuery.isFetching}
            >
              <RefreshCw className={cn('h-4 w-4', summaryQuery.isFetching && 'animate-spin')} />
              Actualizar
            </Button>
            <a href={apiUrl(`/summary/export${buildQuery(filters)}`)} download>
              <Button variant="brand" size="md">
                <Download className="h-4 w-4" /> Exportar conciliación
              </Button>
            </a>
          </>
        }
      />

      {summaryQuery.isError ? (
        <Card className="mb-5 border-red-200 bg-red-50/60">
          <CardContent className="flex flex-col items-start gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="flex items-center gap-2 text-sm text-red-700">
              <AlertTriangle className="h-4 w-4" />
              {summaryQuery.error instanceof ApiError
                ? summaryQuery.error.message
                : 'No se pudo cargar el resumen.'}
            </p>
            <Button variant="secondary" size="sm" onClick={() => void summaryQuery.refetch()}>
              Reintentar
            </Button>
          </CardContent>
        </Card>
      ) : null}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
        <KpiCard
          label="Inventario inicial"
          value={formatNumber(totals?.invInicialMangas)}
          hint="Mangas de apertura"
          icon={Scale}
          tone="neutral"
        />
        <KpiCard
          label="Despachado"
          value={formatNumber(totals?.despachadoMangas)}
          hint="Mangas recibidas en Regional"
          icon={Package}
          tone="info"
        />
        <KpiCard
          label="Facturación"
          value={formatNumber(totals?.facturacionMangas)}
          hint="Mangas consumidas"
          icon={ReceiptText}
          tone="violet"
        />
        <KpiCard
          label="Devoluciones"
          value={formatNumber(totals?.devolucionesMangas)}
          hint="Mangas devueltas a Munchy"
          icon={ArrowLeftRight}
          tone="accent"
        />
        <KpiCard
          label="Inventario físico"
          value={formatNumber(totals?.inventarioFisicoMangas)}
          hint={`${formatDecimal(totals?.inventarioCajas)} cajas equivalentes`}
          icon={Boxes}
          tone="success"
        />
        <KpiCard
          label="Diferencia"
          value={formatSigned(totals?.conciliacionMangas ?? 0)}
          hint="Teórico − físico (mangas)"
          icon={Scale}
          tone={totals && totals.conciliacion !== 0 ? 'danger' : 'success'}
          accent
        />
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px] text-neutral-500">
        <Badge variant={totals && totals.descuadrados > 0 ? 'danger' : 'success'}>
          {formatNumber(totals?.descuadrados)} / {formatNumber(totals?.skus)} SKU descuadrados
        </Badge>
        <span>
          Teórico total: <strong>{formatNumber(totals?.inventarioTeoricoMangas)}</strong> mangas
          ({formatNumber(totals?.inventarioTeorico)} und)
        </span>
        <span>
          Físico total: <strong>{formatNumber(totals?.inventarioFisicoMangas)}</strong> mangas
          ({formatNumber(totals?.inventarioFisico)} und)
        </span>
      </div>

      {summary && !summary.openingStock ? (
        <div className="mt-4 flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="flex items-start gap-2 text-xs leading-relaxed text-amber-800">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            Todavía no hay inventario inicial cargado. La columna «Inv. inicial» está en cero y el
            inventario teórico no reflejará el saldo de apertura de Regional.
          </p>
          <Link href="/inventario-inicial">
            <Button size="sm" variant="secondary">
              <UploadCloud className="h-3.5 w-3.5" /> Cargar inventario inicial
            </Button>
          </Link>
        </div>
      ) : null}

      {summary && !summary.stockCount ? (
        <div className="mt-4 flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="flex items-start gap-2 text-xs leading-relaxed text-amber-800">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            No hay una toma física cargada. El inventario físico está en cero y la conciliación
            mostrará todo el inventario teórico como diferencia.
          </p>
          <Link href="/inventario">
            <Button size="sm" variant="secondary">
              <UploadCloud className="h-3.5 w-3.5" /> Cargar inventario físico
            </Button>
          </Link>
        </div>
      ) : null}

      {summary && summary.stockCount && totals?.descuadrados === 0 ? (
        <div className="mt-4 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs leading-relaxed text-emerald-800">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            <strong>Inventario conciliado.</strong> Los {formatNumber(totals.skus)} SKUs cuadran
            contra la toma física <strong>{summary.stockCount.label}</strong> del{' '}
            {formatDate(summary.stockCount.date)}. Diferencia total: 0 mangas.
          </span>
        </div>
      ) : null}

      {summary && totals && totals.descuadrados > 0 ? (
        <div className="mt-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs leading-relaxed text-red-800">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            <strong>{formatNumber(totals.descuadrados)} SKU(s) con descuadre.</strong> La
            diferencia total es {formatSigned(totals.conciliacionMangas)} mangas (
            {formatSigned(totals.conciliacion)} unidades). Revisa la columna «Diferencia» y filtra
            por descuadres.
          </span>
        </div>
      ) : null}

      <div className="mt-5 grid gap-4 2xl:grid-cols-[minmax(0,1fr)_340px]">
        <Card className="min-w-0">
          <CardHeader className="flex-col gap-3">
            <div className="flex w-full flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <CardTitle>Conciliación por producto</CardTitle>
                <CardDescription>
                  Fórmula del Excel: inicial + despachado − devoluciones − facturación − físico.
                  Los valores se muestran en mangas.
                </CardDescription>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-400" />
                  <Input
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Buscar código o producto"
                    className="h-9 w-full pl-8 text-xs sm:w-[220px]"
                  />
                </div>
                <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-neutral-200 bg-white px-3 py-2 text-[11px] text-neutral-600">
                  <input
                    type="checkbox"
                    checked={onlyDifferences}
                    onChange={(event) => setOnlyDifferences(event.target.checked)}
                    className="h-3.5 w-3.5 accent-brand-600"
                  />
                  Solo descuadres
                </label>
              </div>
            </div>
            <div className="grid w-full gap-2 sm:grid-cols-2 lg:grid-cols-4">
              <Select
                value={openingStockId}
                onChange={(event) => setOpeningStockId(event.target.value)}
                className="h-9 text-xs"
                aria-label="Inventario inicial"
              >
                <option value="">Último inventario inicial</option>
                {(openingQuery.data ?? []).map((item) => (
                  <option key={item.id} value={item.id}>
                    {formatDate(item.date)} · {item.label}
                  </option>
                ))}
              </Select>
              <Select
                value={stockCountId}
                onChange={(event) => setStockCountId(event.target.value)}
                className="h-9 text-xs"
                aria-label="Toma de inventario físico"
              >
                <option value="">Última toma física</option>
                {(stockCountsQuery.data ?? []).map((count) => (
                  <option key={count.id} value={count.id}>
                    {formatDate(count.date)} · {count.label}
                  </option>
                ))}
              </Select>
              <Input
                type="date"
                value={from}
                onChange={(event) => setFrom(event.target.value)}
                className="h-9 text-xs"
                aria-label="Desde"
              />
              <Input
                type="date"
                value={to}
                onChange={(event) => setTo(event.target.value)}
                className="h-9 text-xs"
                aria-label="Hasta"
              />
            </div>
            <p className="text-[10px] text-neutral-400">
              Las fechas filtran despachos, devoluciones y facturación. El inventario inicial y la
              toma física corresponden a las fotos seleccionadas.
            </p>
          </CardHeader>

          <div className="mt-2">
            {summaryQuery.isLoading ? (
              <div className="space-y-2 px-5 pb-5">
                {Array.from({ length: 6 }).map((_, index) => (
                  <div key={index} className="h-10 animate-pulse rounded-lg bg-neutral-100" />
                ))}
              </div>
            ) : rows.length === 0 ? (
              <EmptyState
                icon={Boxes}
                title="Sin resultados"
                description={
                  summary?.rows.length
                    ? 'Ningún producto coincide con el filtro aplicado.'
                    : 'Carga el catálogo, los movimientos y una toma de inventario para comenzar.'
                }
              />
            ) : (
              <TableWrap className="rounded-none border-x-0 border-b-0">
                <Table>
                  <THead>
                    <TR>
                      <TH>Producto</TH>
                      <TH className="text-right">Inicial</TH>
                      <TH className="text-right">Despachos</TH>
                      <TH className="text-right">Devoluciones</TH>
                      <TH className="text-right">Facturación</TH>
                      <TH className="text-right">Teórico</TH>
                      <TH className="text-right">Físico</TH>
                      <TH className="text-right">Diferencia</TH>
                      <TH className="text-right">Und/manga</TH>
                      <TH>Estado</TH>
                    </TR>
                  </THead>
                  <TBody>
                    {pagination.items.map((row) => (
                      <TR key={row.productId}>
                        <TD className="max-w-[320px]">
                          <p className="font-mono text-[11px] text-neutral-500">{row.code}</p>
                          <p className="truncate text-xs font-medium text-neutral-800">
                            {row.description}
                          </p>
                        </TD>
                        <TD className="text-right font-mono text-xs">
                          {formatNumber(row.invInicialMangas)}
                        </TD>
                        <TD className="text-right font-mono text-xs">
                          {formatNumber(row.despachadoMangas)}
                        </TD>
                        <TD className="text-right font-mono text-xs">
                          {formatNumber(row.devolucionesMangas)}
                        </TD>
                        <TD className="text-right font-mono text-xs">
                          {formatNumber(row.facturacionMangas)}
                        </TD>
                        <TD className="text-right font-mono text-xs">
                          {formatNumber(row.inventarioTeoricoMangas)}
                        </TD>
                        <TD className="text-right font-mono text-xs font-medium">
                          {formatNumber(row.inventarioFisicoMangas)}
                        </TD>
                        <TD
                          className={cn(
                            'text-right font-mono text-xs font-semibold',
                            row.conciliado ? 'text-emerald-600' : 'text-red-600',
                          )}
                        >
                          {formatSigned(row.conciliacionMangas)}
                        </TD>
                        <TD className="text-right font-mono text-xs text-neutral-500">
                          {formatNumber(row.unitsPerManga)}
                        </TD>
                        <TD>
                          <Badge variant={row.conciliado ? 'success' : 'danger'}>
                            {row.conciliado ? 'Cuadrado' : 'Descuadre'}
                          </Badge>
                        </TD>
                      </TR>
                    ))}
                  </TBody>
                  {rows.length > 1 ? (
                    <tfoot className="border-t border-neutral-200 bg-neutral-50/70 text-xs font-semibold text-neutral-800">
                      <TR className="hover:bg-transparent">
                        <TD>Totales</TD>
                        <TD className="text-right font-mono">
                          {formatNumber(totals?.invInicialMangas)}
                        </TD>
                        <TD className="text-right font-mono">
                          {formatNumber(totals?.despachadoMangas)}
                        </TD>
                        <TD className="text-right font-mono">
                          {formatNumber(totals?.devolucionesMangas)}
                        </TD>
                        <TD className="text-right font-mono">
                          {formatNumber(totals?.facturacionMangas)}
                        </TD>
                        <TD className="text-right font-mono">
                          {formatNumber(totals?.inventarioTeoricoMangas)}
                        </TD>
                        <TD className="text-right font-mono">
                          {formatNumber(totals?.inventarioFisicoMangas)}
                        </TD>
                        <TD
                          className={cn(
                            'text-right font-mono',
                            (totals?.conciliacion ?? 0) === 0
                              ? 'text-emerald-600'
                              : 'text-red-600',
                          )}
                        >
                          {formatSigned(totals?.conciliacionMangas ?? 0)}
                        </TD>
                        <TD />
                        <TD />
                      </TR>
                    </tfoot>
                  ) : null}
                </Table>
              </TableWrap>
            )}
            {rows.length > 0 ? (
              <Pagination
                page={pagination.page}
                totalPages={pagination.totalPages}
                total={pagination.total}
                onChange={pagination.setPage}
              />
            ) : null}
          </div>
        </Card>

        <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-1">
          <Card>
            <CardHeader>
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Warehouse className="h-4 w-4 text-brand-600" /> Inventario por almacén
                </CardTitle>
                <CardDescription>
                  {summary?.stockCount
                    ? `${summary.stockCount.label} · ${formatDate(summary.stockCount.date)}`
                    : 'Sin toma de inventario'}
                </CardDescription>
              </div>
            </CardHeader>
            <CardContent className="space-y-3 pt-3">
              {!summary?.warehouses.length ? (
                <p className="text-xs leading-relaxed text-neutral-500">
                  Cuando cargues una toma física verás aquí cómo se distribuye el inventario en
                  PT-REGIONA.
                </p>
              ) : (
                summary.warehouses.map((warehouse) => (
                  <div key={warehouse.warehouseId}>
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="truncate font-medium text-neutral-700">
                        {warehouse.warehouseCode}
                      </span>
                      <span className="font-mono text-neutral-500">
                        {formatNumber(warehouse.units)}
                      </span>
                    </div>
                    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-neutral-100">
                      <div
                        className="h-full rounded-full bg-brand-400"
                        style={{ width: `${(warehouse.units / maxWarehouse) * 100}%` }}
                      />
                    </div>
                    <p className="mt-0.5 truncate text-[10px] text-neutral-400">
                      {warehouse.warehouseName} · {warehouse.lines} líneas
                    </p>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div>
                <CardTitle className="flex items-center gap-2">
                  <FileSpreadsheet className="h-4 w-4 text-brand-600" /> Últimas cargas
                </CardTitle>
                <CardDescription>Archivos procesados recientemente.</CardDescription>
              </div>
              <Link
                href="/cargas"
                className="text-[11px] font-medium text-brand-700 hover:text-brand-800"
              >
                Ver todo
              </Link>
            </CardHeader>
            <CardContent className="space-y-2.5 pt-3">
              {!importsQuery.data?.length ? (
                <p className="text-xs text-neutral-500">
                  Aún no hay cargas. Usa la plantilla de cada módulo para comenzar.
                </p>
              ) : (
                importsQuery.data.map((batch) => (
                  <Link
                    key={batch.id}
                    href="/cargas"
                    className="block rounded-lg border border-neutral-100 px-3 py-2 transition hover:border-neutral-200 hover:bg-neutral-50"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-[11px] font-medium text-neutral-700">
                        {batch.typeLabel}
                      </p>
                      <Badge
                        variant={
                          batch.status === 'COMMITTED'
                            ? 'success'
                            : batch.status === 'DISCARDED'
                              ? 'neutral'
                              : 'warning'
                        }
                      >
                        {batch.status === 'COMMITTED'
                          ? 'Confirmada'
                          : batch.status === 'DISCARDED'
                            ? 'Descartada'
                            : 'Pendiente'}
                      </Badge>
                    </div>
                    <p className="mt-0.5 truncate text-[10px] text-neutral-400">
                      {batch.fileName} · {formatDate(batch.createdAt)}
                    </p>
                  </Link>
                ))
              )}
              <Link href="/entradas" className="block pt-1">
                <Button variant="secondary" size="sm" className="w-full">
                  Ir a cargas masivas <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </Link>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
