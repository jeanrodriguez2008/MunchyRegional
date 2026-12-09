'use client';

import { useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Loader2,
  RotateCcw,
  UploadCloud,
  X,
} from 'lucide-react';
import { useRef, useState } from 'react';
import { toast } from 'sonner';
import { Pagination } from '@/components/pagination';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { api, apiUrl, ApiError } from '@/lib/api';
import { formatNumber } from '@/lib/format';
import type { ImportPreview, ImportType } from '@/lib/types';
import { usePagination } from '@/lib/use-pagination';
import { cn } from '@/lib/utils';

const TYPE_INFO: Record<
  ImportType,
  { title: string; description: string; templateNote: string; mergeNote: string | null }
> = {
  ENTRIES: {
    title: 'Carga masiva de despachos',
    description: 'Sube las cajas despachadas de Munchy a PT-REGIONA.',
    templateNote:
      'Puedes usar la plantilla o subir el libro completo: se detecta la hoja ENTRADAS PT-REGIONA.',
    mergeNote:
      'Al repetir un N° Doc o N° TRF, actualiza las líneas coincidentes y agrega las nuevas; las líneas omitidas se conservan.',
  },
  INVOICES: {
    title: 'Carga masiva de facturación Regional',
    description: 'Sube las mangas facturadas/consumidas por Regional y descuenta inventario.',
    templateNote:
      'Puedes usar la plantilla o subir el Excel original: se detecta la hoja FACTURACIÓN.',
    mergeNote:
      'Al repetir un N° Doc o N° TRF, actualiza las líneas coincidentes y agrega las nuevas; las líneas omitidas se conservan.',
  },
  RETURNS: {
    title: 'Carga masiva de devoluciones',
    description: 'Registra los retornos de Regional hacia Munchy.',
    templateNote: 'Compatible con la hoja DEVOLUCIONES PT-REGIONA del Excel original.',
    mergeNote:
      'Al repetir un número de traslado o documento, actualiza las líneas coincidentes y agrega las nuevas; las líneas omitidas se conservan.',
  },
  STOCK_COUNTS: {
    title: 'Carga de inventario físico',
    description: 'Sube la toma física de mangas en PT-REGIONA.',
    templateNote: 'Columnas: FECHA, CODIGO, DESCRIPCION, MANGAS CONTADAS, ALMACEN.',
    mergeNote: null,
  },
  OPENING_STOCKS: {
    title: 'Carga del inventario inicial',
    description: 'Sube el saldo de apertura en mangas (equivalente a la hoja Hoja7 del Excel).',
    templateNote: 'Columnas: FECHA, CODIGO, DESCRIPCION, MANGAS INICIALES.',
    mergeNote: null,
  },
  SUPPLIER_INVOICES: {
    title: 'Carga del corte de facturación',
    description: 'Sube las facturas de Munchy a Regional con sus líneas por O/C y monto.',
    templateNote:
      'Columnas: FECHA, N° FACTURA, O/C, CODIGO, DESCRIPCION, CANT., U.M, MONTO, PERIODO DESDE/HASTA.',
    mergeNote:
      'Al repetir el N° de factura se reemplazan sus líneas con las del archivo; las O/C se cruzan automáticamente con las ventas.',
  },
};

export function ImportPanel({
  type,
  onCommitted,
  embedded = false,
}: {
  type: ImportType;
  onCommitted?: () => void;
  /** Quita el marco de tarjeta; útil cuando el panel vive dentro de un diálogo. */
  embedded?: boolean;
}) {
  const queryClient = useQueryClient();
  const inputRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [committing, setCommitting] = useState(false);
  const [dragging, setDragging] = useState(false);
  const info = TYPE_INFO[type];

  async function handleFile(file: File) {
    setLoading(true);
    setPreview(null);
    setFileName(file.name);
    try {
      const result = await api.upload<ImportPreview>(`/imports/${type}/preview`, file);
      setPreview(result);
      if (result.errorRows > 0) {
        toast.warning(
          `${result.errorRows} fila(s) con error. Corrige el archivo antes de confirmar.`,
        );
      } else {
        toast.success(`${result.validRows} fila(s) listas para confirmar.`);
      }
    } catch (error) {
      const message =
        error instanceof ApiError ? error.message : 'No se pudo procesar el archivo.';
      toast.error(message);
      setFileName(null);
      if (inputRef.current) inputRef.current.value = '';
    } finally {
      setLoading(false);
    }
  }

  async function commit() {
    if (!preview) return;
    setCommitting(true);
    try {
      const result = await api.post<{ created: number; updated: number; typeLabel: string }>(
        `/imports/${preview.batchId}/commit`,
      );
      toast.success(
        `Carga confirmada: ${formatNumber(result.created)} nuevo(s) y ${formatNumber(result.updated)} actualizado(s) de ${result.typeLabel.toLowerCase()}.`,
      );
      reset();
      await queryClient.invalidateQueries();
      onCommitted?.();
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : 'No se pudo confirmar la carga.');
    } finally {
      setCommitting(false);
    }
  }

  async function discard() {
    if (!preview) return;
    try {
      await api.delete(`/imports/${preview.batchId}`);
    } catch {
      // la carga puede haber expirado; igual limpiamos la vista
    }
    reset();
  }

  function reset() {
    setPreview(null);
    setFileName(null);
    setLoading(false);
    if (inputRef.current) inputRef.current.value = '';
  }

  const previewPagination = usePagination(preview?.rows ?? []);

  return (
    <Card className={cn('overflow-hidden', embedded && 'overflow-visible border-0 shadow-none')}>
      <CardHeader
        className={cn(
          'flex-col gap-1 sm:flex-row sm:items-center sm:justify-between',
          embedded && 'px-0 pt-0',
        )}
      >
        <div>
          <CardTitle className="flex items-center gap-2">
            <FileSpreadsheet className="h-4 w-4 text-brand-600" />
            {info.title}
          </CardTitle>
          <CardDescription>{info.description}</CardDescription>
        </div>
        <a href={apiUrl(`/imports/templates/${type}`)} download>
          <Button variant="secondary" size="sm">
            <Download className="h-3.5 w-3.5" /> Descargar plantilla
          </Button>
        </a>
      </CardHeader>

      <CardContent className={cn('space-y-4 pt-4', embedded && 'px-0 pb-0')}>
        {!preview && !loading ? (
          <div
            onDragOver={(event) => {
              event.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(event) => {
              event.preventDefault();
              setDragging(false);
              const file = event.dataTransfer.files?.[0];
              if (file) void handleFile(file);
            }}
            className={cn(
              'flex flex-col items-center justify-center rounded-xl border border-dashed px-6 py-8 text-center transition',
              dragging
                ? 'border-brand-500 bg-brand-50'
                : 'border-neutral-300 bg-neutral-50/60 hover:border-brand-300 hover:bg-brand-50/40',
            )}
          >
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white text-brand-600 shadow-sm ring-1 ring-neutral-200">
              <UploadCloud className="h-5 w-5" />
            </div>
            <p className="mt-3 text-sm font-medium text-neutral-800">
              Arrastra el Excel aquí o usa el botón
            </p>
            <Button
              size="sm"
              className="mt-2.5"
              onClick={() => inputRef.current?.click()}
            >
              <UploadCloud className="h-3.5 w-3.5" /> Seleccionar archivo
            </Button>
            <p className="mt-2 text-[11px] text-neutral-500">{info.templateNote}</p>
            {info.mergeNote ? (
              <p className="mt-1 text-[10px] text-neutral-500">{info.mergeNote}</p>
            ) : null}
            <p className="mt-2 text-[10px] text-neutral-400">
              .xlsx · máximo 10 MB · no se guarda nada hasta confirmar
            </p>
            <p className="mt-1 text-[10px] text-neutral-400">
              También puedes subir el libro completo: el sistema detecta la hoja según el tipo de carga.
            </p>
          </div>
        ) : null}

        <input
          ref={inputRef}
          type="file"
          accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          className="hidden"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) void handleFile(file);
          }}
        />

        {loading ? (
          <div className="flex items-center justify-center gap-2 rounded-xl border border-neutral-200 bg-neutral-50 px-4 py-10 text-sm text-neutral-600">
            <Loader2 className="h-4 w-4 animate-spin text-brand-600" />
            Leyendo y validando {fileName ?? 'archivo'}...
          </div>
        ) : null}

        {preview ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2 rounded-lg border border-neutral-200 bg-neutral-50/60 px-3 py-2.5">
              <FileSpreadsheet className="h-4 w-4 text-neutral-400" />
              <span className="max-w-[260px] truncate text-xs font-medium text-neutral-700">
                {preview.fileName}
              </span>
              <span className="text-neutral-300">·</span>
              <span className="text-[11px] text-neutral-500">
                {formatNumber(preview.totalRows)} filas
              </span>
              <Badge variant="success">{formatNumber(preview.validRows)} válidas</Badge>
              {preview.errorRows > 0 ? (
                <Badge variant="danger">{formatNumber(preview.errorRows)} con error</Badge>
              ) : (
                <Badge variant="info">
                  <CheckCircle2 className="h-3 w-3" /> Todo listo
                </Badge>
              )}
              <button
                onClick={reset}
                className="ml-auto rounded-md p-1 text-neutral-400 hover:bg-white hover:text-neutral-700"
                aria-label="Quitar archivo"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            {preview.errorRows > 0 ? (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-[11px] leading-relaxed text-red-700">
                <p className="flex items-center gap-1.5 font-semibold">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  Hay {formatNumber(preview.errorRows)} fila(s) que no se pueden importar
                </p>
                <p className="mt-1">
                  Revisa la columna «Observaciones». Corrige el Excel y vuelve a subirlo. La
                  importación es todo o nada.
                </p>
              </div>
            ) : null}

            <div className="overflow-hidden rounded-xl border border-neutral-200">
              <div className="overflow-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead className="sticky top-0 z-10 bg-neutral-50 text-[10px] uppercase tracking-wide text-neutral-500">
                    <tr className="border-b border-neutral-200">
                      <th className="px-3 py-2 font-semibold">Fila</th>
                      {preview.columns.map((column) => (
                        <th key={column.key} className="whitespace-nowrap px-3 py-2 font-semibold">
                          {column.label}
                        </th>
                      ))}
                      <th className="px-3 py-2 font-semibold">Observaciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100">
                    {previewPagination.items.map((row) => (
                      <tr
                        key={row.rowNumber}
                        className={row.status === 'ERROR' ? 'bg-red-50/60' : undefined}
                      >
                        <td className="px-3 py-2 text-neutral-400">{row.rowNumber}</td>
                        {preview.columns.map((column) => (
                          <td
                            key={column.key}
                            className="max-w-[220px] truncate px-3 py-2 text-neutral-700"
                            title={String(row.values[column.key] ?? '')}
                          >
                            {row.values[column.key] ?? '—'}
                          </td>
                        ))}
                        <td className="px-3 py-2 text-[11px] text-red-600">
                          {row.errors.length
                            ? row.errors.map((issue) => issue.message).join(' · ')
                            : ''}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Pagination
                page={previewPagination.page}
                totalPages={previewPagination.totalPages}
                total={previewPagination.total}
                onChange={previewPagination.setPage}
              />
              {preview.truncated ? (
                <div className="border-t border-neutral-100 bg-neutral-50 px-3 py-2 text-[10px] text-neutral-500">
                  La vista previa muestra 300 filas de {formatNumber(preview.totalRows)}. Todas
                  las filas válidas se importarán al confirmar.
                </div>
              ) : null}
            </div>

            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-[11px] text-neutral-500">
                {preview.errorRows > 0
                  ? 'Corrige las filas marcadas para habilitar la confirmación.'
                  : 'La previsualización no modifica el inventario hasta que confirmes.'}
              </p>
              <div className="flex items-center gap-2">
                <Button variant="ghost" size="sm" onClick={discard} disabled={committing}>
                  <RotateCcw className="h-3.5 w-3.5" /> Descartar
                </Button>
                <Button
                  size="sm"
                  onClick={commit}
                  disabled={preview.errorRows > 0 || committing}
                >
                  {committing ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  )}
                  Confirmar importación
                </Button>
              </div>
            </div>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
