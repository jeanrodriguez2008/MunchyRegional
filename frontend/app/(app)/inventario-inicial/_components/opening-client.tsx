'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CalendarDays,
  ClipboardCheck,
  Layers,
  Loader2,
  RefreshCw,
  Scale,
  Search,
  Trash2,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { useAuth } from '@/components/auth/auth-provider';
import { EmptyState } from '@/components/empty-state';
import { ImportPanel } from '@/components/import-panel';
import { KpiCard } from '@/components/kpi-card';
import { PageHeader } from '@/components/page-header';
import { Pagination } from '@/components/pagination';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useConfirm } from '@/components/ui/confirm-provider';
import { Input } from '@/components/ui/field';
import { Table, TBody, TD, TH, THead, TR, TableWrap } from '@/components/ui/table';
import { ApiError, api } from '@/lib/api';
import { formatDate, formatDateTime, formatNumber } from '@/lib/format';
import type { OpeningStockDetail, OpeningStockSummary } from '@/lib/types';
import { usePagination } from '@/lib/use-pagination';
import { cn } from '@/lib/utils';

export function OpeningClient() {
  const { user } = useAuth();
  const confirm = useConfirm();
  const canManage = user?.role === 'ADMIN';
  const queryClient = useQueryClient();
  const [selectedId, setSelectedId] = useState('');
  const [search, setSearch] = useState('');
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const stocksQuery = useQuery({
    queryKey: ['opening-stocks'],
    queryFn: () => api.get<OpeningStockSummary[]>('/opening-stocks'),
  });

  const stocks = stocksQuery.data ?? [];

  useEffect(() => {
    if (!stocks.length) {
      if (selectedId) setSelectedId('');
      return;
    }
    if (!selectedId || !stocks.some((stock) => stock.id === selectedId)) {
      setSelectedId(stocks[0].id);
    }
  }, [stocks, selectedId]);

  const detailQuery = useQuery({
    queryKey: ['opening-stock', selectedId],
    queryFn: () => api.get<OpeningStockDetail>(`/opening-stocks/${selectedId}`),
    enabled: Boolean(selectedId),
  });

  const detail = detailQuery.data;
  const rows = useMemo(() => {
    if (!detail) return [];
    const term = search.trim().toLowerCase();
    if (!term) return detail.lines;
    return detail.lines.filter(
      (line) =>
        line.productCode.toLowerCase().includes(term) ||
        line.productDescription.toLowerCase().includes(term),
    );
  }, [detail, search]);

  const pagination = usePagination(rows);
  const stocksPagination = usePagination(stocks);

  async function remove(stock: OpeningStockSummary) {
    const accepted = await confirm({
      title: 'Eliminar inventario inicial',
      message: `«${stock.label}» del ${formatDate(stock.date)}`,
      detail:
        'Esta acción no se puede deshacer. El resumen dejará de usar esta foto de apertura.',
      confirmLabel: 'Eliminar inventario inicial',
      tone: 'danger',
      icon: Trash2,
    });
    if (!accepted) return;
    setDeletingId(stock.id);
    try {
      await api.delete(`/opening-stocks/${stock.id}`);
      toast.success('Inventario inicial eliminado.');
      setSelectedId('');
      await queryClient.invalidateQueries({ queryKey: ['opening-stocks'] });
      await queryClient.invalidateQueries({ queryKey: ['opening-stock'] });
      await queryClient.invalidateQueries({ queryKey: ['summary'] });
    } catch (error) {
      toast.error(
        error instanceof ApiError ? error.message : 'No se pudo eliminar el inventario inicial.',
      );
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div>
      <PageHeader
        eyebrow="Operación"
        title="Inventario inicial"
        description="Saldo de apertura en mangas (Hoja7 del Excel). Es la base de la fórmula: inicial + despachos − devoluciones − facturación."
        icon={Scale}
        actions={
          <Button
            variant="secondary"
            onClick={() => {
              void stocksQuery.refetch();
              void detailQuery.refetch();
            }}
            disabled={stocksQuery.isFetching}
          >
            <RefreshCw className={cn('h-4 w-4', stocksQuery.isFetching && 'animate-spin')} />
            Actualizar
          </Button>
        }
      />

      {detail ? (
        <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <KpiCard
            label="Mangas iniciales"
            value={formatNumber(detail.totalMangas)}
            hint="Saldo de apertura"
            icon={Layers}
            tone="brand"
          />
          <KpiCard
            label="Unidades"
            value={formatNumber(detail.totalUnits)}
            hint="Mangas × und/manga"
            icon={Scale}
            tone="success"
          />
          <KpiCard
            label="Líneas"
            value={formatNumber(detail.totalLines)}
            hint="Productos con saldo inicial"
            icon={ClipboardCheck}
            tone="info"
          />
          <KpiCard
            label="Fecha del inventario"
            value={formatDate(detail.date)}
            hint={detail.source === 'CARGA' ? 'Importado desde Excel' : 'Foto de apertura'}
            icon={CalendarDays}
            tone="violet"
          />
        </div>
      ) : null}

      <div className="grid gap-4 xl:grid-cols-[300px_minmax(0,1fr)]">
        <Card className="h-fit">
          <CardHeader>
            <div>
              <CardTitle>Fotos de apertura</CardTitle>
              <CardDescription>{formatNumber(stocks.length)} en el historial.</CardDescription>
            </div>
          </CardHeader>
          <CardContent className="space-y-2 pt-3">
            {stocksQuery.isLoading ? (
              <div className="flex items-center justify-center py-8 text-xs text-neutral-500">
                <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" /> Cargando…
              </div>
            ) : !stocks.length ? (
              <p className="text-xs leading-relaxed text-neutral-500">
                {canManage
                  ? 'Aún no hay inventario inicial. Descarga la plantilla y carga la hoja Hoja7 del Excel.'
                  : 'Aún no hay inventario inicial registrado.'}
              </p>
            ) : (
              stocksPagination.items.map((stock) => (
                <div
                  key={stock.id}
                  className={cn(
                    'group rounded-lg border px-3 py-2.5 transition',
                    stock.id === selectedId
                      ? 'border-brand-300 bg-brand-50/70'
                      : 'border-neutral-100 hover:border-neutral-200 hover:bg-neutral-50',
                  )}
                >
                  <button onClick={() => setSelectedId(stock.id)} className="w-full text-left">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-xs font-medium text-neutral-800">{stock.label}</p>
                      <Badge variant={stock.source === 'CARGA' ? 'info' : 'neutral'}>
                        {stock.source === 'CARGA' ? 'Excel' : 'Foto'}
                      </Badge>
                    </div>
                    <p className="mt-1 text-[10px] text-neutral-400">
                      {formatDate(stock.date)} · {formatNumber(stock.totalMangas)} mangas ·{' '}
                      {stock.totalLines} líneas
                    </p>
                  </button>
                  <div className="mt-1.5 flex items-center justify-between">
                    <span className="text-[10px] text-neutral-400">
                      {formatDateTime(stock.createdAt)}
                    </span>
                    {canManage ? (
                      <button
                        onClick={() => void remove(stock)}
                        disabled={deletingId === stock.id}
                        className="rounded p-1 text-neutral-300 hover:bg-white hover:text-red-600"
                        aria-label="Eliminar inventario inicial"
                      >
                        {deletingId === stock.id ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <Trash2 className="h-3 w-3" />
                        )}
                      </button>
                    ) : null}
                  </div>
                </div>
              ))
            )}
            {stocks.length > 0 ? (
              <Pagination
                page={stocksPagination.page}
                totalPages={stocksPagination.totalPages}
                total={stocksPagination.total}
                onChange={stocksPagination.setPage}
              />
            ) : null}
          </CardContent>
        </Card>

        <Card className="min-w-0">
          <CardHeader className="flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle>Detalle del inventario inicial</CardTitle>
              <CardDescription>
                {detail
                  ? `${detail.label} · ${detail.totalLines} productos.`
                  : 'Selecciona una foto para ver el detalle.'}
              </CardDescription>
            </div>
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-400" />
              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Buscar producto"
                className="h-9 w-full pl-8 text-xs sm:w-[240px]"
              />
            </div>
          </CardHeader>

          {!selectedId ? (
            <EmptyState
              icon={Scale}
              title="Sin inventario inicial seleccionado"
              description="Carga la primera foto de apertura desde la plantilla."
            />
          ) : detailQuery.isLoading ? (
            <div className="flex items-center justify-center gap-2 py-16 text-sm text-neutral-500">
              <Loader2 className="h-4 w-4 animate-spin" /> Cargando detalle…
            </div>
          ) : detailQuery.isError ? (
            <div className="px-5 py-10 text-center text-sm text-red-600">
              {detailQuery.error instanceof ApiError
                ? detailQuery.error.message
                : 'No se pudo cargar el inventario inicial.'}
            </div>
          ) : !rows.length ? (
            <EmptyState
              icon={ClipboardCheck}
              title="Sin líneas"
              description="La foto no tiene líneas que coincidan con la búsqueda."
            />
          ) : (
            <TableWrap className="rounded-none border-x-0 border-b-0">
              <Table>
                <THead>
                  <TR>
                    <TH>Producto</TH>
                    <TH className="text-right">Mangas</TH>
                    <TH className="text-right">Und/manga</TH>
                    <TH className="text-right">Unidades</TH>
                  </TR>
                </THead>
                <TBody>
                  {pagination.items.map((line) => (
                    <TR key={line.id}>
                      <TD className="max-w-[340px]">
                        <p className="font-mono text-[11px] text-neutral-500">
                          {line.productCode}
                        </p>
                        <p className="truncate text-xs font-medium text-neutral-800">
                          {line.productDescription}
                        </p>
                      </TD>
                      <TD className="text-right font-mono text-xs">
                        {formatNumber(line.mangas)}
                      </TD>
                      <TD className="text-right font-mono text-xs text-neutral-500">
                        {formatNumber(line.unitsPerManga)}
                      </TD>
                      <TD className="text-right font-mono text-xs font-semibold">
                        {formatNumber(line.quantity)}
                      </TD>
                    </TR>
                  ))}
                </TBody>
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
        </Card>
      </div>

      {canManage ? (
        <div className="mt-4">
          <ImportPanel
            type="OPENING_STOCKS"
            onCommitted={() => {
              setSelectedId('');
              void stocksQuery.refetch();
            }}
          />
        </div>
      ) : null}
    </div>
  );
}
