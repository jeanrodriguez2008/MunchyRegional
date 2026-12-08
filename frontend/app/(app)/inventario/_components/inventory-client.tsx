'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Boxes,
  CalendarDays,
  ClipboardCheck,
  Loader2,
  RefreshCw,
  Search,
  Store,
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
import type { StockCountDetail, StockCountSummary } from '@/lib/types';
import { usePagination } from '@/lib/use-pagination';
import { cn } from '@/lib/utils';

export function InventoryClient() {
  const { user } = useAuth();
  const confirm = useConfirm();
  const canManage = user?.role === 'ADMIN';
  const queryClient = useQueryClient();
  const [selectedId, setSelectedId] = useState('');
  const [search, setSearch] = useState('');
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const countsQuery = useQuery({
    queryKey: ['stock-counts'],
    queryFn: () => api.get<StockCountSummary[]>('/stock-counts'),
  });

  const counts = countsQuery.data ?? [];

  useEffect(() => {
    if (!counts.length) {
      if (selectedId) setSelectedId('');
      return;
    }
    if (!selectedId || !counts.some((count) => count.id === selectedId)) {
      setSelectedId(counts[0].id);
    }
  }, [counts, selectedId]);

  const detailQuery = useQuery({
    queryKey: ['stock-count', selectedId],
    queryFn: () => api.get<StockCountDetail>(`/stock-counts/${selectedId}`),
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
        line.productDescription.toLowerCase().includes(term) ||
        line.warehouseCode.toLowerCase().includes(term),
    );
  }, [detail, search]);

  const pagination = usePagination(rows);
  const countsPagination = usePagination(counts);

  async function remove(count: StockCountSummary) {
    const accepted = await confirm({
      title: 'Eliminar toma de inventario',
      message: `«${count.label}» del ${formatDate(count.date)}`,
      detail:
        'Esta acción no se puede deshacer. El resumen dejará de usar esta toma para la conciliación.',
      confirmLabel: 'Eliminar toma',
      tone: 'danger',
      icon: Trash2,
    });
    if (!accepted) return;
    setDeletingId(count.id);
    try {
      await api.delete(`/stock-counts/${count.id}`);
      toast.success('Toma de inventario eliminada.');
      setSelectedId('');
      await queryClient.invalidateQueries({ queryKey: ['stock-counts'] });
      await queryClient.invalidateQueries({ queryKey: ['stock-count'] });
      await queryClient.invalidateQueries({ queryKey: ['summary'] });
    } catch (error) {
      toast.error(
        error instanceof ApiError ? error.message : 'No se pudo eliminar la toma.',
      );
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div>
      <PageHeader
        eyebrow="Operación"
        title="Inventario físico"
        description="Toma física de mangas en el depósito PT-REGIONA. El resumen usa la toma más reciente o la que elijas."
        icon={Boxes}
        actions={
          <Button
            variant="secondary"
            onClick={() => {
              void countsQuery.refetch();
              void detailQuery.refetch();
            }}
            disabled={countsQuery.isFetching}
          >
            <RefreshCw className={cn('h-4 w-4', countsQuery.isFetching && 'animate-spin')} />
            Actualizar
          </Button>
        }
      />

      {detail ? (
        <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <KpiCard
            label="Unidades en inventario"
            value={formatNumber(detail.totalUnits)}
            hint={`${formatNumber(
              detail.lines.reduce((sum, line) => sum + line.mangas, 0),
            )} mangas contadas`}
            icon={Boxes}
            tone="success"
          />
          <KpiCard
            label="Líneas"
            value={formatNumber(detail.totalLines)}
            hint="Producto × PT-REGIONA"
            icon={ClipboardCheck}
            tone="info"
          />
          <KpiCard
            label="Almacén"
            value={detail.lines[0]?.warehouseCode ?? 'PT-REGIONA'}
            hint="Depósito en consignación"
            icon={Store}
            tone="brand"
          />
          <KpiCard
            label="Fecha de la toma"
            value={formatDate(detail.date)}
            hint={detail.source === 'CARGA' ? 'Importada desde Excel' : 'Creada manualmente'}
            icon={CalendarDays}
            tone="violet"
          />
        </div>
      ) : null}

      <div className="grid gap-4 xl:grid-cols-[300px_minmax(0,1fr)]">
        <Card className="h-fit">
          <CardHeader>
            <div>
              <CardTitle>Tomas de inventario</CardTitle>
              <CardDescription>{formatNumber(counts.length)} en el historial.</CardDescription>
            </div>
          </CardHeader>
          <CardContent className="space-y-2 pt-3">
            {countsQuery.isLoading ? (
              <div className="flex items-center justify-center py-8 text-xs text-neutral-500">
                <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" /> Cargando…
              </div>
            ) : !counts.length ? (
              <p className="text-xs leading-relaxed text-neutral-500">
                {canManage
                  ? 'Aún no hay tomas. Descarga la plantilla y carga el inventario físico de PT-REGIONA.'
                  : 'Aún no hay tomas de inventario registradas.'}
              </p>
            ) : (
              countsPagination.items.map((count) => (
                <div
                  key={count.id}
                  className={cn(
                    'group rounded-lg border px-3 py-2.5 transition',
                    count.id === selectedId
                      ? 'border-brand-300 bg-brand-50/70'
                      : 'border-neutral-100 hover:border-neutral-200 hover:bg-neutral-50',
                  )}
                >
                  <button
                    onClick={() => setSelectedId(count.id)}
                    className="w-full text-left"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-xs font-medium text-neutral-800">{count.label}</p>
                      <Badge variant={count.source === 'CARGA' ? 'info' : 'neutral'}>
                        {count.source === 'CARGA' ? 'Excel' : 'Manual'}
                      </Badge>
                    </div>
                    <p className="mt-1 text-[10px] text-neutral-400">
                      {formatDate(count.date)} · {formatNumber(count.totalUnits)} unds ·{' '}
                      {count.totalLines} líneas
                    </p>
                  </button>
                  <div className="mt-1.5 flex items-center justify-between">
                    <span className="text-[10px] text-neutral-400">
                      {formatDateTime(count.createdAt)}
                    </span>
                    {canManage ? (
                      <button
                        onClick={() => void remove(count)}
                        disabled={deletingId === count.id}
                        className="rounded p-1 text-neutral-300 hover:bg-white hover:text-red-600"
                        aria-label="Eliminar toma"
                      >
                        {deletingId === count.id ? (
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
            {counts.length > 0 ? (
              <Pagination
                page={countsPagination.page}
                totalPages={countsPagination.totalPages}
                total={countsPagination.total}
                onChange={countsPagination.setPage}
              />
            ) : null}
          </CardContent>
        </Card>

        <Card className="min-w-0">
          <CardHeader className="flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle>Detalle de la toma</CardTitle>
              <CardDescription>
                {detail
                  ? `${detail.label} · ${detail.totalLines} líneas de inventario.`
                  : 'Selecciona una toma para ver el detalle.'}
              </CardDescription>
            </div>
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-400" />
              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Buscar producto o almacén"
                className="h-9 w-full pl-8 text-xs sm:w-[240px]"
              />
            </div>
          </CardHeader>

          {!selectedId ? (
            <EmptyState
              icon={Boxes}
              title="Sin toma seleccionada"
              description="Carga la primera toma física desde la plantilla de inventario."
            />
          ) : detailQuery.isLoading ? (
            <div className="flex items-center justify-center gap-2 py-16 text-sm text-neutral-500">
              <Loader2 className="h-4 w-4 animate-spin" /> Cargando detalle…
            </div>
          ) : detailQuery.isError ? (
            <div className="px-5 py-10 text-center text-sm text-red-600">
              {detailQuery.error instanceof ApiError
                ? detailQuery.error.message
                : 'No se pudo cargar la toma.'}
            </div>
          ) : !rows.length ? (
            <EmptyState
              icon={ClipboardCheck}
              title="Sin líneas"
              description="La toma no tiene líneas que coincidan con la búsqueda."
            />
          ) : (
            <TableWrap className="rounded-none border-x-0 border-b-0">
              <Table>
                <THead>
                  <TR>
                    <TH>Producto</TH>
                    <TH>Almacén</TH>
                    <TH className="text-right">Mangas</TH>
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
                      <TD>
                        <p className="font-mono text-xs text-neutral-700">
                          {line.warehouseCode}
                        </p>
                        <p className="truncate text-[10px] text-neutral-400">
                          {line.warehouseName}
                        </p>
                      </TD>
                      <TD className="whitespace-nowrap text-right">
                        <span className="font-mono text-xs">
                          {formatNumber(line.mangas)}
                        </span>{' '}
                        <Badge variant="neutral">{line.unit}</Badge>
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
            type="STOCK_COUNTS"
            onCommitted={() => {
              setSelectedId('');
              void countsQuery.refetch();
            }}
          />
        </div>
      ) : null}
    </div>
  );
}
