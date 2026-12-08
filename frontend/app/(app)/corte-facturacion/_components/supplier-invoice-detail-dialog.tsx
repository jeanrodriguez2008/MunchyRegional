'use client';

import { useQuery } from '@tanstack/react-query';
import { Ban, Loader2 } from 'lucide-react';
import { Pagination } from '@/components/pagination';
import { Badge } from '@/components/ui/badge';
import { Dialog } from '@/components/ui/dialog';
import { ApiError } from '@/lib/api';
import { formatDate, formatDateTime, formatMoney, formatNumber } from '@/lib/format';
import { usePagination } from '@/lib/use-pagination';
import { getSupplierInvoice } from '../_services/billing';

/** Detalle de una factura de Munchy: cabecera + líneas por O/C. */
export function SupplierInvoiceDetailDialog({
  invoiceId,
  onClose,
}: {
  invoiceId: string | null;
  onClose: () => void;
}) {
  const query = useQuery({
    queryKey: ['supplier-invoice', invoiceId],
    queryFn: () => getSupplierInvoice(invoiceId as string),
    enabled: Boolean(invoiceId),
  });

  const invoice = query.data;
  const annulled =
    (invoice?.status ?? '').trim().toUpperCase() === 'ANULADA';
  const totalUnits = invoice?.lines.reduce((sum, line) => sum + line.quantity, 0) ?? 0;
  const totalAmount = invoice?.lines.reduce((sum, line) => sum + line.amount, 0) ?? 0;
  const linesPagination = usePagination(invoice?.lines ?? []);

  return (
    <Dialog
      open={Boolean(invoiceId)}
      onClose={onClose}
      title={invoice ? `Factura ${invoice.number}` : 'Detalle de factura'}
      description={
        invoice
          ? `${invoice.supplier} · emitida el ${formatDate(invoice.date)}`
          : 'Factura de Munchy del corte de facturación'
      }
      size="lg"
      footer={
        <button
          onClick={onClose}
          className="rounded-lg border border-neutral-200 bg-white px-4 py-2 text-xs font-medium text-neutral-700 transition hover:bg-neutral-50"
        >
          Cerrar
        </button>
      }
    >
      {query.isLoading ? (
        <div className="flex items-center justify-center gap-2 py-12 text-sm text-neutral-500">
          <Loader2 className="h-4 w-4 animate-spin" /> Cargando factura…
        </div>
      ) : query.isError ? (
        <div className="py-10 text-center text-sm text-red-600">
          {query.error instanceof ApiError
            ? query.error.message
            : 'No se pudo cargar la factura.'}
        </div>
      ) : invoice ? (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <InfoCell label="N° Factura" value={invoice.number} mono />
            <InfoCell label="Fecha" value={formatDate(invoice.date)} />
            <InfoCell
              label="Periodo"
              value={
                invoice.periodFrom || invoice.periodTo
                  ? `${formatDate(invoice.periodFrom)} – ${formatDate(invoice.periodTo)}`
                  : '—'
              }
            />
            <div>
              <p className="mb-1 text-[11px] font-medium text-neutral-500">Estado</p>
              <Badge variant={annulled ? 'danger' : 'success'}>
                {annulled ? 'Anulada' : 'Activa'}
              </Badge>
            </div>
          </div>

          {annulled ? (
            <div className="rounded-xl border border-accent-200 bg-accent-50 px-4 py-3 text-xs leading-relaxed text-accent-800">
              <p className="flex items-center gap-1.5 font-bold">
                <Ban className="h-3.5 w-3.5" /> Factura anulada
              </p>
              <p className="mt-1">
                <strong>Motivo:</strong>{' '}
                {invoice.annulReason ?? 'Sin motivo registrado'}
              </p>
              {invoice.annulledAt ? (
                <p className="mt-1 text-accent-700">
                  Anulada el {formatDateTime(invoice.annulledAt)}
                  {invoice.annulledBy ? ` por ${invoice.annulledBy}` : ''}.
                </p>
              ) : null}
            </div>
          ) : null}

          {invoice.notes ? (
            <p className="rounded-lg bg-neutral-50 px-3 py-2 text-xs text-neutral-600">
              {invoice.notes}
            </p>
          ) : null}

          <div className="overflow-x-auto rounded-xl border border-neutral-200">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-neutral-200 bg-neutral-50/70 text-[10px] uppercase tracking-wide text-neutral-500">
                  <th className="px-3 py-2 font-semibold">O/C</th>
                  <th className="px-3 py-2 font-semibold">Producto</th>
                  <th className="px-3 py-2 text-right font-semibold">Cantidad</th>
                  <th className="px-3 py-2 font-semibold">U.M</th>
                  <th className="px-3 py-2 text-right font-semibold">Unidades</th>
                  <th className="px-3 py-2 text-right font-semibold">Monto</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {linesPagination.items.map((line) => (
                  <tr key={line.id}>
                    <td className="px-3 py-2 font-mono font-semibold text-neutral-800">
                      {line.oc}
                    </td>
                    <td className="max-w-[240px] px-3 py-2">
                      <p className="truncate font-mono text-[10px] text-neutral-400">
                        {line.productCode}
                      </p>
                      <p className="truncate text-neutral-700">{line.productDescription}</p>
                    </td>
                    <td className="px-3 py-2 text-right font-mono">
                      {formatNumber(line.rawQuantity)}
                    </td>
                    <td className="px-3 py-2">
                      <Badge variant="neutral">{line.unit}</Badge>
                    </td>
                    <td className="px-3 py-2 text-right font-mono font-semibold">
                      {formatNumber(line.quantity)}
                    </td>
                    <td className="px-3 py-2 text-right font-mono">
                      {formatMoney(line.amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t border-neutral-200 bg-neutral-50/70 text-xs font-semibold text-neutral-800">
                  <td className="px-3 py-2" colSpan={4}>
                    {invoice.lines.length} línea(s)
                  </td>
                  <td className="px-3 py-2 text-right font-mono">
                    {formatNumber(totalUnits)}
                  </td>
                  <td className="px-3 py-2 text-right font-mono">
                    {formatMoney(totalAmount)}
                  </td>
                </tr>
              </tfoot>
            </table>
            <Pagination
              page={linesPagination.page}
              totalPages={linesPagination.totalPages}
              total={linesPagination.total}
              onChange={linesPagination.setPage}
            />
          </div>
        </div>
      ) : null}
    </Dialog>
  );
}

function InfoCell({
  label,
  value,
  mono,
}: {
  label: string;
  value: string;
  mono?: boolean;
}) {
  return (
    <div>
      <p className="mb-1 text-[11px] font-medium text-neutral-500">{label}</p>
      <p className={`text-sm text-neutral-800 ${mono ? 'font-mono font-semibold' : ''}`}>
        {value}
      </p>
    </div>
  );
}
