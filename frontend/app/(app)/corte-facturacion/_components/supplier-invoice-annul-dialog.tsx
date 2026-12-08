'use client';

import { useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Ban, Loader2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Field, Textarea } from '@/components/ui/field';
import { ApiError } from '@/lib/api';
import { formatDate, formatMoney, formatNumber } from '@/lib/format';
import type { SupplierInvoice } from '@/lib/types';
import { annulSupplierInvoice } from '../_services/billing';

/**
 * Anulación de una factura de Munchy. No elimina el registro: exige un motivo,
 * lo guarda para auditoría y deja la factura marcada como ANULADA.
 */
export function SupplierInvoiceAnnulDialog({
  invoice,
  onClose,
}: {
  invoice: SupplierInvoice | null;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setReason('');
    setError(null);
  }, [invoice?.id]);

  const totalUnits =
    invoice?.lines.reduce((sum, line) => sum + line.quantity, 0) ?? 0;
  const totalAmount =
    invoice?.lines.reduce((sum, line) => sum + line.amount, 0) ?? 0;
  const canSubmit = reason.trim().length >= 5;

  function close() {
    if (saving) return;
    setReason('');
    setError(null);
    onClose();
  }

  async function submit() {
    if (!invoice) return;
    const cleanReason = reason.trim();
    if (cleanReason.length < 5) {
      setError('Indica el motivo de la anulación (mínimo 5 caracteres).');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await annulSupplierInvoice(invoice.id, cleanReason);
      toast.success(
        'Factura anulada. Ya puedes cargar una factura corregida con el mismo número.',
      );
      await queryClient.invalidateQueries({ queryKey: ['supplier-invoices'] });
      await queryClient.invalidateQueries({
        queryKey: ['supplier-invoice', invoice.id],
      });
      await queryClient.invalidateQueries({ queryKey: ['reconciliation'] });
      await queryClient.invalidateQueries({
        queryKey: ['dashboard-Munchy-reconciliation'],
      });
      await queryClient.invalidateQueries({ queryKey: ['oc-options'] });
      setReason('');
      onClose();
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : 'No se pudo anular la factura.',
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog
      open={Boolean(invoice)}
      onClose={close}
      title="Anular factura de Munchy"
      description="La factura no se elimina: queda en el historial como anulada y podrás cargar una nueva con el mismo número."
      size="md"
      footer={
        <>
          <Button variant="secondary" onClick={close} disabled={saving}>
            Cancelar
          </Button>
          <Button
            variant="danger"
            onClick={() => void submit()}
            disabled={saving || !canSubmit}
          >
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Ban className="h-4 w-4" />
            )}
            Anular factura
          </Button>
        </>
      }
    >
      {invoice ? (
        <div className="space-y-4">
          <div className="rounded-xl border border-neutral-200 bg-neutral-50/70 p-3">
            <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
              <Info label="Factura" value={invoice.number} mono />
              <Info label="Fecha" value={formatDate(invoice.date)} />
              <Info
                label="Unidades"
                value={`${formatNumber(totalUnits)} und`}
              />
              <Info label="Monto" value={formatMoney(totalAmount)} />
            </div>
          </div>

          <div className="flex items-start gap-2 rounded-xl border border-accent-200 bg-accent-50 px-3 py-2.5 text-xs leading-relaxed text-accent-800">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              <strong>Importante:</strong> la factura anulada dejará de contar
              en la conciliación del corte. Para corregirla, carga una nueva
              factura con el mismo número.
            </span>
          </div>

          <Field label="Motivo de la anulación (obligatorio)">
            <Textarea
              value={reason}
              onChange={(event) => {
                setReason(event.target.value);
                setError(null);
              }}
              placeholder="Ej.: monto incorrecto, O/C equivocada, factura duplicada…"
              className="min-h-24"
              maxLength={500}
              autoFocus
            />
          </Field>

          <div className="flex items-center justify-between gap-3 text-[11px]">
            <span className={error ? 'font-medium text-accent-700' : 'text-neutral-500'}>
              {error ?? 'Mínimo 5 caracteres. El motivo quedará guardado en el historial.'}
            </span>
            <span className="shrink-0 tabular-nums text-neutral-400">
              {reason.length}/500
            </span>
          </div>
        </div>
      ) : null}
    </Dialog>
  );
}

function Info({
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
      <p className="mb-0.5 text-[10px] font-semibold uppercase tracking-wide text-neutral-500">
        {label}
      </p>
      <p className={`text-neutral-800 ${mono ? 'font-mono font-semibold' : ''}`}>
        {value}
      </p>
    </div>
  );
}
