'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CheckCircle2,
  Download,
  Eye,
  FileSpreadsheet,
  Loader2,
  RefreshCw,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { EmptyState } from '@/components/empty-state';
import { PageHeader } from '@/components/page-header';
import { Pagination } from '@/components/pagination';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useConfirm } from '@/components/ui/confirm-provider';
import { Dialog } from '@/components/ui/dialog';
import { Table, TBody, TD, TH, THead, TR, TableWrap } from '@/components/ui/table';
import { ApiError, api, apiUrl } from '@/lib/api';
import { formatDate, formatDateTime, formatNumber } from '@/lib/format';
import type { ImportBatch, ImportBatchDetail, ImportType } from '@/lib/types';
import { usePagination } from '@/lib/use-pagination';
import { cn } from '@/lib/utils';
import { BulkUploadDialog } from './bulk-upload-dialog';

const TEMPLATES: { type: ImportType; label: string }[] = [
  { type: 'OPENING_STOCKS', label: 'Inventario inicial' },
  { type: 'ENTRIES', label: 'Despachos / Entradas' },
  { type: 'INVOICES', label: 'Facturación Regional' },
  { type: 'RETURNS', label: 'Devoluciones' },
  { type: 'STOCK_COUNTS', label: 'Inventario físico' },
  { type: 'SUPPLIER_INVOICES', label: 'Corte de facturación' },
];

const statusVariant = (status: string) =>
  status === 'COMMITTED' ? 'success' : status === 'DISCARDED' ? 'neutral' : 'warning';

const statusLabel = (status: string) =>
  status === 'COMMITTED' ? 'Confirmada' : status === 'DISCARDED' ? 'Descartada' : 'Pendiente';

export function ImportsClient() {
  const queryClient = useQueryClient();
  const confirm = useConfirm();
  const [detailId, setDetailId] = useState<string | null>(null);
  const [workingId, setWorkingId] = useState<string | null>(null);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadType, setUploadType] = useState<ImportType>('ENTRIES');

  const importsQuery = useQuery({
    queryKey: ['imports', 'history'],
    queryFn: () => api.get<ImportBatch[]>('/imports?limit=100'),
  });

  const detailQuery = useQuery({
    queryKey: ['import-detail', detailId],
    queryFn: () => api.get<ImportBatchDetail>(`/imports/${detailId}`),
    enabled: Boolean(detailId),
  });

  const batches = importsQuery.data ?? [];
  const importsPagination = usePagination(batches);
  const errors = detailQuery.data?.errors ?? [];
  const errorsPagination = usePagination(errors);
  const previewRows = detailQuery.data?.preview.rows ?? [];
  const previewPagination = usePagination(previewRows);

  async function commit(batch: ImportBatch) {
    setWorkingId(batch.id);
    try {
      const result = await api.post<{ created: number }>(`/imports/${batch.id}/commit`);
      toast.success(`Carga confirmada: ${formatNumber(result.created)} registros.`);
      await queryClient.invalidateQueries();
    } catch (error) {
      toast.error(
        error instanceof ApiError ? error.message : 'No se pudo confirmar la carga.',
      );
    } finally {
      setWorkingId(null);
    }
  }

  async function discard(batch: ImportBatch) {
    const accepted = await confirm({
      title: 'Descartar carga pendiente',
      message: batch.fileName,
      detail:
        'La carga se eliminará y no se aplicará al inventario. Esta acción no se puede deshacer.',
      confirmLabel: 'Descartar carga',
      tone: 'danger',
      icon: Trash2,
    });
    if (!accepted) return;
    setWorkingId(batch.id);
    try {
      await api.delete(`/imports/${batch.id}`);
      toast.success('Carga descartada.');
      await queryClient.invalidateQueries({ queryKey: ['imports'] });
    } catch (error) {
      toast.error(
        error instanceof ApiError ? error.message : 'No se pudo descartar la carga.',
      );
    } finally {
      setWorkingId(null);
    }
  }

  function openUpload(type: ImportType = 'ENTRIES') {
    setUploadType(type);
    setUploadOpen(true);
  }

  return (
    <div>
      <PageHeader
        eyebrow="Auditoría"
        title="Historial de cargas"
        description="Cada archivo que subes queda registrado. Las cargas pendientes pueden confirmarse o descartarse; las confirmadas ya impactaron el inventario."
        icon={UploadCloud}
        actions={
          <>
            <Button onClick={() => openUpload()}>
              <UploadCloud className="h-4 w-4" />
              Subir archivo
            </Button>
            <Button
              variant="secondary"
              onClick={() => void importsQuery.refetch()}
              disabled={importsQuery.isFetching}
            >
              <RefreshCw
                className={cn('h-4 w-4', importsQuery.isFetching && 'animate-spin')}
              />
              Actualizar
            </Button>
          </>
        }
      />

      <Card className="mb-4">
        <CardHeader>
          <div>
            <CardTitle>Plantillas disponibles</CardTitle>
            <CardDescription>
              Descarga la plantilla del módulo que necesites; incluye catálogo y desplegables.
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent className="grid gap-2 pt-3 sm:grid-cols-2 lg:grid-cols-4">
          {TEMPLATES.map((template) => (
            <a key={template.type} href={apiUrl(`/imports/templates/${template.type}`)} download>
              <div className="flex items-center justify-between gap-2 rounded-lg border border-neutral-200 px-3 py-2.5 transition hover:border-brand-300 hover:bg-brand-50/50">
                <div className="flex items-center gap-2">
                  <FileSpreadsheet className="h-4 w-4 text-brand-600" />
                  <span className="text-xs font-medium text-neutral-700">{template.label}</span>
                </div>
                <Download className="h-3.5 w-3.5 text-neutral-400" />
              </div>
            </a>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div>
            <CardTitle>Cargas recientes</CardTitle>
            <CardDescription>
              {formatNumber(importsQuery.data?.length ?? 0)} archivos procesados.
            </CardDescription>
          </div>
        </CardHeader>

        {importsQuery.isLoading ? (
          <div className="flex items-center justify-center gap-2 py-16 text-sm text-neutral-500">
            <Loader2 className="h-4 w-4 animate-spin" /> Cargando historial…
          </div>
        ) : importsQuery.isError ? (
          <div className="px-5 py-10 text-center text-sm text-red-600">
            {importsQuery.error instanceof ApiError
              ? importsQuery.error.message
              : 'No se pudo cargar el historial.'}
          </div>
        ) : !importsQuery.data?.length ? (
          <EmptyState
            icon={UploadCloud}
            title="Sin cargas todavía"
            description="Sube tu primer Excel para comenzar. Aquí verás la auditoría de cada archivo importado."
            action={
              <Button size="sm" onClick={() => openUpload()}>
                <UploadCloud className="h-3.5 w-3.5" />
                Seleccionar archivo
              </Button>
            }
          />
        ) : (
          <TableWrap className="rounded-none border-x-0 border-b-0">
            <Table>
              <THead>
                <TR>
                  <TH>Fecha</TH>
                  <TH>Tipo</TH>
                  <TH>Archivo</TH>
                  <TH className="text-right">Filas</TH>
                  <TH className="text-right">Errores</TH>
                  <TH>Estado</TH>
                  <TH>Confirmada</TH>
                  <TH />
                </TR>
              </THead>
              <TBody>
                {importsPagination.items.map((batch) => (
                  <TR key={batch.id}>
                    <TD className="whitespace-nowrap text-xs">{formatDate(batch.createdAt)}</TD>
                    <TD>
                      <Badge variant="info">{batch.typeLabel}</Badge>
                    </TD>
                    <TD className="max-w-[260px] truncate font-mono text-[11px] text-neutral-600">
                      {batch.fileName}
                    </TD>
                    <TD className="text-right font-mono text-xs">
                      {formatNumber(batch.totalRows)}
                    </TD>
                    <TD className="text-right font-mono text-xs">
                      {batch.errorRows > 0 ? (
                        <span className="text-red-600">{formatNumber(batch.errorRows)}</span>
                      ) : (
                        <span className="text-emerald-600">0</span>
                      )}
                    </TD>
                    <TD>
                      <Badge variant={statusVariant(batch.status)}>
                        {statusLabel(batch.status)}
                      </Badge>
                    </TD>
                    <TD className="whitespace-nowrap text-[11px] text-neutral-500">
                      {batch.committedAt ? formatDateTime(batch.committedAt) : '—'}
                    </TD>
                    <TD>
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => setDetailId(batch.id)}
                          aria-label="Ver detalle"
                        >
                          <Eye className="h-3.5 w-3.5 text-neutral-400" />
                        </Button>
                        {batch.status === 'VALIDATED' ? (
                          <>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => void discard(batch)}
                              disabled={workingId === batch.id}
                              aria-label="Descartar carga"
                            >
                              <Trash2 className="h-3.5 w-3.5 text-neutral-400 hover:text-red-600" />
                            </Button>
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() => void commit(batch)}
                              disabled={workingId === batch.id || batch.errorRows > 0}
                              title={
                                batch.errorRows > 0
                                  ? 'Corrige el archivo y vuelve a subirlo'
                                  : 'Confirmar importación'
                              }
                            >
                              {workingId === batch.id ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <CheckCircle2 className="h-3.5 w-3.5" />
                              )}
                              Confirmar
                            </Button>
                          </>
                        ) : null}
                      </div>
                    </TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          </TableWrap>
        )}
        {batches.length > 0 ? (
          <Pagination
            page={importsPagination.page}
            totalPages={importsPagination.totalPages}
            total={importsPagination.total}
            onChange={importsPagination.setPage}
          />
        ) : null}
      </Card>

      <Dialog
        open={Boolean(detailId)}
        onClose={() => setDetailId(null)}
        title="Detalle de la carga"
        description="Revisa los errores detectados antes de volver a subir el archivo."
        size="xl"
        footer={
          <Button variant="secondary" size="sm" onClick={() => setDetailId(null)}>
            Cerrar
          </Button>
        }
      >
        {detailQuery.isLoading ? (
          <div className="flex items-center justify-center py-10 text-sm text-neutral-500">
            <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Cargando detalle…
          </div>
        ) : detailQuery.data ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2 rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-2 text-[11px] text-neutral-600">
              <FileSpreadsheet className="h-4 w-4 text-neutral-400" />
              <span className="font-medium">{detailQuery.data.fileName}</span>
              <Badge variant="info">{detailQuery.data.typeLabel}</Badge>
              <Badge variant={statusVariant(detailQuery.data.status)}>
                {statusLabel(detailQuery.data.status)}
              </Badge>
              <span>
                {formatNumber(detailQuery.data.totalRows)} filas ·{' '}
                {formatNumber(detailQuery.data.errorRows)} con error
              </span>
            </div>

            {detailQuery.data.errors.length ? (
              <div className="overflow-hidden rounded-lg border border-red-200">
                <div className="max-h-[320px] overflow-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="sticky top-0 bg-red-50 text-[10px] uppercase tracking-wide text-red-700">
                      <tr>
                        <th className="px-3 py-2">Fila</th>
                        <th className="px-3 py-2">Errores</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-red-100 bg-white">
                      {errorsPagination.items.map((error) => (
                        <tr key={error.rowNumber}>
                          <td className="px-3 py-2 font-mono text-neutral-500">
                            {error.rowNumber}
                          </td>
                          <td className="px-3 py-2 text-red-700">
                            {error.errors.map((issue) => issue.message).join(' · ')}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <Pagination
                  page={errorsPagination.page}
                  totalPages={errorsPagination.totalPages}
                  total={errorsPagination.total}
                  onChange={errorsPagination.setPage}
                />
              </div>
            ) : (
              <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700">
                Esta carga no tiene errores.
              </p>
            )}

            {detailQuery.data.preview.rows.length ? (
              <div className="space-y-2">
                <p className="text-xs font-medium text-neutral-700">
                  Primeras filas del archivo
                </p>
                <TableWrap className="max-h-[320px] overflow-auto">
                  <Table>
                    <THead>
                      <TR>
                        <TH>Fila</TH>
                        {detailQuery.data.preview.columns.map((column) => (
                          <TH key={column.key}>{column.label}</TH>
                        ))}
                      </TR>
                    </THead>
                    <TBody>
                      {previewPagination.items.map((row) => (
                        <TR key={row.rowNumber}>
                          <TD className="text-[11px] text-neutral-400">{row.rowNumber}</TD>
                          {detailQuery.data.preview.columns.map((column) => (
                            <TD
                              key={column.key}
                              className="max-w-[180px] truncate text-[11px]"
                            >
                              {String(row.values[column.key] ?? '—')}
                            </TD>
                          ))}
                        </TR>
                      ))}
                    </TBody>
                  </Table>
                </TableWrap>
                <Pagination
                  page={previewPagination.page}
                  totalPages={previewPagination.totalPages}
                  total={previewPagination.total}
                  onChange={previewPagination.setPage}
                />
              </div>
            ) : null}
          </div>
        ) : (
          <p className="py-6 text-center text-sm text-red-600">No se pudo cargar el detalle.</p>
        )}
      </Dialog>

      <BulkUploadDialog
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        initialType={uploadType}
      />
    </div>
  );
}
