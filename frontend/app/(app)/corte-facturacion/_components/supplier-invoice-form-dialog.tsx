'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Calculator, Loader2, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Field, Input, Select, Textarea } from '@/components/ui/field';
import { ApiError, api } from '@/lib/api';
import { formatMoney, formatNumber, todayIso } from '@/lib/format';
import { productUnitOptions, unitFactor } from '@/lib/inventory';
import type { Product } from '@/lib/types';
import { supplierInvoiceSchema } from '../_schemas/supplier-invoice';
import { createSupplierInvoice, getPendingBilling, listOcOptions } from '../_services/billing';

interface LineDraft {
  key: number;
  oc: string;
  productId: string;
  unit: string;
  quantity: string;
  amount: string;
}

const emptyHeader = {
  number: '',
  date: todayIso(),
  periodFrom: '',
  periodTo: '',
  notes: '',
};

let lineSequence = 0;
function createLine(): LineDraft {
  lineSequence += 1;
  return { key: lineSequence, oc: '', productId: '', unit: 'UND', quantity: '', amount: '' };
}

/** Clave normalizada O/C + producto para comparar el disponible a facturar. */
function availabilityKey(oc: string, productId: string): string {
  return `${oc.trim().toUpperCase()}\u0000${productId}`;
}

/**
 * Formulario de factura de Munchy: datos de cabecera + editor de líneas
 * (O/C, producto, cantidad y monto por línea).
 */
export function SupplierInvoiceFormDialog({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [header, setHeader] = useState(emptyHeader);
  const [lines, setLines] = useState<LineDraft[]>(() => [createLine()]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const productsQuery = useQuery({
    queryKey: ['products'],
    queryFn: () => api.get<Product[]>('/products'),
    enabled: open,
  });
  const ocOptionsQuery = useQuery({
    queryKey: ['oc-options'],
    queryFn: listOcOptions,
    enabled: open,
  });
  // Saldo por facturar por O/C y producto: limita cuántas unidades se pueden
  // cargar sin dejar la O/C en estado Excedida.
  const availabilityQuery = useQuery({
    queryKey: ['reconciliation-pending', 'invoice-form'],
    queryFn: () => getPendingBilling({}),
    enabled: open,
  });

  const products = productsQuery.data ?? [];
  const ocOptions = ocOptionsQuery.data ?? [];

  function updateHeader(key: keyof typeof emptyHeader, value: string) {
    setHeader((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: '' }));
    setFormError(null);
  }

  function updateLine(key: number, patch: Partial<LineDraft>) {
    const index = lines.findIndex((line) => line.key === key);
    setLines((current) =>
      current.map((line) => (line.key === key ? { ...line, ...patch } : line)),
    );
    setErrors((current) => {
      const next = { ...current };
      Object.keys(next).forEach((field) => {
        if (field.startsWith(`lines.${index}.`)) delete next[field];
      });
      return next;
    });
    setFormError(null);
  }

  function changeProduct(key: number, productId: string) {
    const product = products.find((item) => item.id === productId);
    setLines((current) =>
      current.map((line) =>
        line.key === key
          ? {
              ...line,
              productId,
              unit: product?.unitsPerManga ? product.displayUnit : 'UND',
            }
          : line,
      ),
    );
  }

  function removeLine(key: number) {
    setLines((current) => (current.length > 1 ? current.filter((line) => line.key !== key) : current));
    // Los índices de error de líneas cambian: se limpian para no marcar otra.
    setErrors((current) => {
      const next: Record<string, string> = {};
      Object.entries(current).forEach(([field, message]) => {
        if (!field.startsWith('lines.')) next[field] = message;
      });
      return next;
    });
  }

  function lineUnits(line: LineDraft): number {
    const product = products.find((item) => item.id === line.productId);
    const factor = unitFactor(product, line.unit);
    const raw = Number(line.quantity) || 0;
    return factor && raw > 0 ? Math.round(raw * factor.factor) : 0;
  }

  const totalUnits = lines.reduce((sum, line) => sum + lineUnits(line), 0);
  const totalAmount = lines.reduce((sum, line) => sum + (Number(line.amount) || 0), 0);

  // Disponible por O/C + producto = vendido − facturado (saldo por facturar).
  const availability = new Map<string, number>();
  for (const item of availabilityQuery.data?.items ?? []) {
    if (item.saldo <= 0) continue;
    const key = availabilityKey(item.oc, item.productId);
    availability.set(key, (availability.get(key) ?? 0) + item.saldo);
  }

  const requestedByKey = new Map<string, number>();
  for (const line of lines) {
    if (!line.oc.trim() || !line.productId) continue;
    const units = lineUnits(line);
    if (units <= 0) continue;
    const key = availabilityKey(line.oc, line.productId);
    requestedByKey.set(key, (requestedByKey.get(key) ?? 0) + units);
  }

  const exceededByKey = new Map<
    string,
    { available: number; requested: number; excess: number }
  >();
  for (const [key, requested] of requestedByKey) {
    const available = availability.get(key) ?? 0;
    if (requested > available) {
      exceededByKey.set(key, {
        available,
        requested,
        excess: requested - available,
      });
    }
  }
  // Solo se bloquea cuando ya se conoce el disponible; el servidor vuelve a
  // validar al guardar aunque el aviso local no haya cargado.
  const availabilityReady = availabilityQuery.isSuccess;
  const hasExceeded = availabilityReady && exceededByKey.size > 0;

  function reset() {
    setHeader({ ...emptyHeader, date: todayIso() });
    setLines([createLine()]);
    setErrors({});
    setFormError(null);
  }

  function scrollFormToTop() {
    requestAnimationFrame(() => {
      document
        .querySelector('[role="dialog"]')
        ?.parentElement?.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  async function submit() {
    // safeParse aplica la coerción de cantidad y monto a números.
    const values = {
      ...header,
      lines: lines.map((line) => ({
        oc: line.oc,
        productId: line.productId,
        unit: line.unit,
        quantity: line.quantity,
        amount: line.amount,
      })),
    };

    const parsed = supplierInvoiceSchema.safeParse(values);
    if (!parsed.success) {
      const fieldErrors: Record<string, string> = {};
      parsed.error.issues.forEach((issue) => {
        fieldErrors[issue.path.join('.')] = issue.message;
      });
      setErrors(fieldErrors);
      setFormError(
        'No se pudo guardar: revisa los campos marcados en rojo. Faltan datos obligatorios o hay valores inválidos.',
      );
      toast.error('Revisa los campos marcados antes de guardar la factura.');
      scrollFormToTop();
      return;
    }

    if (hasExceeded) {
      setFormError(
        'No se puede guardar: una o más líneas exceden las unidades vendidas por O/C y producto. Revisa las líneas marcadas en rojo.',
      );
      toast.error('Corrige las líneas excedidas antes de guardar la factura.');
      scrollFormToTop();
      return;
    }

    setSaving(true);
    setFormError(null);
    try {
      await createSupplierInvoice(parsed.data);
      toast.success('Factura de Munchy registrada.');
      reset();
      onClose();
      await queryClient.invalidateQueries({ queryKey: ['supplier-invoices'] });
      await queryClient.invalidateQueries({ queryKey: ['reconciliation'] });
      await queryClient.invalidateQueries({ queryKey: ['reconciliation-pending'] });
      await queryClient.invalidateQueries({ queryKey: ['oc-options'] });
    } catch (error) {
      if (error instanceof ApiError) {
        const fieldErrors: Record<string, string> = {};
        error.issues?.forEach((issue) => {
          fieldErrors[issue.path] = issue.message;
        });
        setErrors(fieldErrors);
        setFormError(error.message);
        toast.error(error.message);
      } else {
        setFormError('No se pudo guardar la factura. Intenta nuevamente.');
        toast.error('No se pudo guardar la factura.');
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Nueva factura de Munchy"
      description="Una factura puede cubrir varias O/C: agrega una línea por producto y O/C."
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancelar
          </Button>
          <Button onClick={() => void submit()} disabled={saving || hasExceeded} aria-busy={saving}>
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Plus className="h-4 w-4" />
            )}
            {saving ? 'Guardando…' : 'Guardar factura'}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {formError ? (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-accent-200 bg-accent-50 px-3 py-2.5 text-xs leading-relaxed text-accent-800"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span className="whitespace-pre-line">{formError}</span>
          </div>
        ) : null}

        {hasExceeded ? (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-xs leading-relaxed text-red-700"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              No se puede guardar:{' '}
              {exceededByKey.size === 1
                ? 'una línea excede'
                : `${exceededByKey.size} líneas exceden`}{' '}
              las unidades vendidas por O/C y producto. Corrige la O/C o la cantidad
              en las líneas marcadas en rojo.
            </span>
          </div>
        ) : null}

        {productsQuery.isError ? (
          <div className="flex items-start justify-between gap-3 rounded-xl border border-accent-200 bg-accent-50 px-3 py-2.5 text-xs text-accent-800">
            <span className="flex items-start gap-2">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              No se pudo cargar el catálogo de productos. Sin productos no se
              puede guardar la factura.
            </span>
            <button
              type="button"
              onClick={() => void productsQuery.refetch()}
              className="shrink-0 font-semibold underline underline-offset-2"
            >
              Reintentar
            </button>
          </div>
        ) : null}

        {availabilityQuery.isError ? (
          <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs text-amber-800">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              No se pudo verificar el saldo disponible por O/C y producto. El servidor
              bloqueará el guardado si alguna línea se excede.
            </span>
          </div>
        ) : null}

        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="N° Factura">
            <Input
              value={header.number}
              onChange={(event) => updateHeader('number', event.target.value)}
              placeholder="F-0001"
            />
            {errors.number ? (
              <p className="mt-1 text-[11px] text-red-600">{errors.number}</p>
            ) : null}
          </Field>
          <Field label="Fecha de emisión">
            <Input
              type="date"
              value={header.date}
              onChange={(event) => updateHeader('date', event.target.value)}
            />
            {errors.date ? (
              <p className="mt-1 text-[11px] text-red-600">{errors.date}</p>
            ) : null}
          </Field>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Periodo desde (opcional)">
            <Input
              type="date"
              value={header.periodFrom}
              onChange={(event) => updateHeader('periodFrom', event.target.value)}
            />
          </Field>
          <Field label="Periodo hasta (opcional)">
            <Input
              type="date"
              value={header.periodTo}
              onChange={(event) => updateHeader('periodTo', event.target.value)}
            />
          </Field>
        </div>
        {errors.periodFrom || errors.periodTo ? (
          <p className="text-[11px] text-red-600">{errors.periodFrom || errors.periodTo}</p>
        ) : null}

        <Field label="Notas (opcional)">
          <Textarea
            value={header.notes}
            onChange={(event) => updateHeader('notes', event.target.value)}
            placeholder="Referencia del corte, observaciones…"
            className="min-h-16"
          />
        </Field>

        <datalist id="corte-oc-options">
          {ocOptions.map((oc) => (
            <option key={oc} value={oc} />
          ))}
        </datalist>

        <div className="rounded-xl border border-neutral-200 bg-neutral-50/70 p-3">
          <div className="mb-2 flex items-center justify-between">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-neutral-500">
              Líneas de la factura
            </p>
            <Button variant="secondary" size="sm" onClick={() => setLines((c) => [...c, createLine()])}>
              <Plus className="h-3.5 w-3.5" /> Agregar línea
            </Button>
          </div>

          <div className="space-y-3">
            {lines.map((line, index) => {
              const product = products.find((item) => item.id === line.productId);
              const units = lineUnits(line);
              const key =
                line.oc.trim() && line.productId
                  ? availabilityKey(line.oc, line.productId)
                  : null;
              const available = key ? availability.get(key) ?? 0 : 0;
              const exceeded = key ? exceededByKey.get(key) : undefined;
              return (
                <div
                  key={line.key}
                  className="rounded-lg border border-neutral-200 bg-white p-3"
                >
                  <div className="grid gap-2 sm:grid-cols-[130px_1fr_110px]">
                    <Field label="O/C">
                      <Input
                        list="corte-oc-options"
                        value={line.oc}
                        onChange={(event) => updateLine(line.key, { oc: event.target.value })}
                        placeholder="36427"
                      />
                      {errors[`lines.${index}.oc`] ? (
                        <p className="mt-1 text-[11px] text-red-600">
                          {errors[`lines.${index}.oc`]}
                        </p>
                      ) : null}
                    </Field>
                    <Field label="Producto">
                      <Select
                        value={line.productId}
                        onChange={(event) => changeProduct(line.key, event.target.value)}
                      >
                        <option value="">Selecciona un producto…</option>
                        {products.map((item) => (
                          <option key={item.id} value={item.id}>
                            {item.code} · {item.description}
                          </option>
                        ))}
                      </Select>
                      {errors[`lines.${index}.productId`] ? (
                        <p className="mt-1 text-[11px] text-red-600">
                          {errors[`lines.${index}.productId`]}
                        </p>
                      ) : null}
                    </Field>
                    <Field label="U.M">
                      <Select
                        value={line.unit}
                        onChange={(event) => updateLine(line.key, { unit: event.target.value })}
                      >
                        {productUnitOptions(product).map((option) => (
                          <option key={option.value} value={option.value}>
                            {option.label}
                          </option>
                        ))}
                      </Select>
                    </Field>
                  </div>

                  <div className="mt-2 grid gap-2 sm:grid-cols-[110px_130px_1fr_auto] sm:items-end">
                    <Field label="Cantidad">
                      <Input
                        type="number"
                        min="0"
                        step="1"
                        value={line.quantity}
                        onChange={(event) =>
                          updateLine(line.key, { quantity: event.target.value })
                        }
                        placeholder="0"
                      />
                      {errors[`lines.${index}.quantity`] ? (
                        <p className="mt-1 text-[11px] text-red-600">
                          {errors[`lines.${index}.quantity`]}
                        </p>
                      ) : null}
                    </Field>
                    <Field label="Monto USD">
                      <Input
                        type="number"
                        min="0"
                        step="0.01"
                        value={line.amount}
                        onChange={(event) => updateLine(line.key, { amount: event.target.value })}
                        placeholder="0.00"
                      />
                      {errors[`lines.${index}.amount`] ? (
                        <p className="mt-1 text-[11px] text-red-600">
                          {errors[`lines.${index}.amount`]}
                        </p>
                      ) : null}
                    </Field>
                    <div className="flex h-10 items-center justify-between gap-2 rounded-lg border border-brand-200 bg-brand-50 px-2 font-mono text-xs font-semibold text-brand-800">
                      <span>{formatNumber(units)} unds</span>
                      <span>{formatMoney(Number(line.amount) || 0)}</span>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => removeLine(line.key)}
                      disabled={lines.length === 1}
                      aria-label="Quitar línea"
                      title="Quitar línea"
                    >
                      <Trash2 className="h-3.5 w-3.5 text-neutral-400 hover:text-red-600" />
                    </Button>
                  </div>

                  {key && availabilityReady ? (
                    exceeded ? (
                      <p className="mt-2 flex items-start gap-1.5 rounded-lg border border-red-200 bg-red-50 px-2.5 py-2 text-[11px] leading-relaxed text-red-700">
                        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                        <span>
                          Excede lo vendido en esta O/C y producto: disponible{' '}
                          <strong>{formatNumber(exceeded.available)} und</strong>, intentas
                          facturar <strong>{formatNumber(exceeded.requested)} und</strong>{' '}
                          (exceso {formatNumber(exceeded.excess)}). Ajusta la O/C o la
                          cantidad.
                        </span>
                      </p>
                    ) : (
                      <p className="mt-2 text-[11px] text-neutral-500">
                        Disponible para facturar en esta O/C y producto:{' '}
                        <strong className="text-neutral-700">
                          {formatNumber(available)} und
                        </strong>
                      </p>
                    )
                  ) : null}
                </div>
              );
            })}
          </div>

          {errors.lines ? (
            <p className="mt-2 text-[11px] text-red-600">{errors.lines}</p>
          ) : null}

          <div className="mt-3 flex items-center justify-between rounded-lg bg-ink-900 px-3 py-2 text-xs text-neutral-200">
            <span className="flex items-center gap-2">
              <Calculator className="h-3.5 w-3.5 text-brand-300" />
              {lines.length} línea(s)
            </span>
            <span className="font-mono">
              {formatNumber(totalUnits)} unds · {formatMoney(totalAmount)}
            </span>
          </div>
        </div>
      </div>
    </Dialog>
  );
}
