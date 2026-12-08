'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeftRight, Calculator, Loader2 } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Field, Input, Select } from '@/components/ui/field';
import { ApiError, api } from '@/lib/api';
import { formatNumber, todayIso } from '@/lib/format';
import { productUnitOptions, unitFactor } from '@/lib/inventory';
import type { Product, Warehouse } from '@/lib/types';
import { returnSchema, type ReturnFormValues } from '../_schemas/return';
import { createReturn } from '../_services/returns';

const emptyForm = {
  date: todayIso(),
  productId: '',
  unit: 'CJA',
  quantity: '',
  sourceWarehouseId: '',
  targetWarehouseId: '',
  transferNumber: '',
  driver: '',
  reason: '',
};

export function ReturnForm() {
  const queryClient = useQueryClient();
  const [form, setForm] = useState(emptyForm);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const productsQuery = useQuery({
    queryKey: ['products'],
    queryFn: () => api.get<Product[]>('/products'),
  });
  const warehousesQuery = useQuery({
    queryKey: ['warehouses'],
    queryFn: () => api.get<Warehouse[]>('/warehouses'),
  });

  const products = productsQuery.data ?? [];
  const warehouses = warehousesQuery.data ?? [];
  const product = products.find((item) => item.id === form.productId);
  const factor = unitFactor(product, form.unit);
  const raw = Number(form.quantity) || 0;
  const totalUnits = factor && raw > 0 ? Math.round(raw * factor.factor) : 0;

  function update(key: keyof typeof emptyForm, value: string) {
    setForm((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: '' }));
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const parsed = returnSchema.safeParse(form);
    if (!parsed.success) {
      const fieldErrors: Record<string, string> = {};
      parsed.error.issues.forEach((issue) => {
        fieldErrors[String(issue.path[0])] = issue.message;
      });
      setErrors(fieldErrors);
      return;
    }

    setSaving(true);
    try {
      await createReturn(parsed.data as ReturnFormValues);
      toast.success('Devolución registrada. Resta unidades en el resumen.');
      setForm({ ...emptyForm, date: form.date, sourceWarehouseId: form.sourceWarehouseId });
      setErrors({});
      await queryClient.invalidateQueries({ queryKey: ['returns'] });
      await queryClient.invalidateQueries({ queryKey: ['summary'] });
    } catch (error) {
      toast.error(
        error instanceof ApiError ? error.message : 'No se pudo guardar la devolución.',
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle className="flex items-center gap-2">
            <ArrowLeftRight className="h-4 w-4 text-brand-600" /> Registrar devolución
          </CardTitle>
          <CardDescription>
            Baja o traslado por avería; en la conciliación resta unidades.
          </CardDescription>
        </div>
      </CardHeader>
      <CardContent className="pt-4">
        <form onSubmit={submit} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Fecha">
              <Input
                type="date"
                value={form.date}
                onChange={(event) => update('date', event.target.value)}
              />
            </Field>
            <Field label="N° TRF">
              <Input
                value={form.transferNumber}
                onChange={(event) => update('transferNumber', event.target.value)}
                placeholder="TRF-001"
              />
            </Field>
          </div>

          <Field label="Producto">
            <Select
              value={form.productId}
              onChange={(event) => {
                const next = products.find((item) => item.id === event.target.value);
                setForm((current) => ({
                  ...current,
                  productId: event.target.value,
                  unit: next ? 'CJA' : 'CJA',
                }));
                setErrors((current) => ({ ...current, productId: '' }));
              }}
            >
              <option value="">Selecciona un producto…</option>
              {products.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.code} · {item.description}
                </option>
              ))}
            </Select>
            {errors.productId ? (
              <p className="mt-1 text-[11px] text-red-600">{errors.productId}</p>
            ) : null}
          </Field>

          <div className="grid grid-cols-[1fr_90px_90px] gap-2">
            <Field label="U.M">
              <Select value={form.unit} onChange={(event) => update('unit', event.target.value)}>
                {productUnitOptions(product).map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Cantidad">
              <Input
                type="number"
                min="0"
                step="1"
                value={form.quantity}
                onChange={(event) => update('quantity', event.target.value)}
                placeholder="0"
              />
            </Field>
            <Field label="Total unds">
              <div className="flex h-10 items-center justify-end rounded-lg border border-brand-200 bg-brand-50 px-2 font-mono text-xs font-semibold text-brand-800">
                {formatNumber(totalUnits)}
              </div>
            </Field>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Almacén de salida">
              <Select
                value={form.sourceWarehouseId}
                onChange={(event) => update('sourceWarehouseId', event.target.value)}
              >
                <option value="">Selecciona…</option>
                {warehouses.map((warehouse) => (
                  <option key={warehouse.id} value={warehouse.id}>
                    {warehouse.code}
                  </option>
                ))}
              </Select>
              {errors.sourceWarehouseId ? (
                <p className="mt-1 text-[11px] text-red-600">{errors.sourceWarehouseId}</p>
              ) : null}
            </Field>
            <Field label="Almacén destino">
              <Select
                value={form.targetWarehouseId}
                onChange={(event) => update('targetWarehouseId', event.target.value)}
              >
                <option value="">Sin destino</option>
                {warehouses.map((warehouse) => (
                  <option key={warehouse.id} value={warehouse.id}>
                    {warehouse.code}
                  </option>
                ))}
              </Select>
            </Field>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Chofer">
              <Input
                value={form.driver}
                onChange={(event) => update('driver', event.target.value)}
                placeholder="Nombre"
              />
            </Field>
            <Field label="Motivo">
              <Input
                value={form.reason}
                onChange={(event) => update('reason', event.target.value)}
                placeholder="Avería, vencimiento…"
              />
            </Field>
          </div>

          <div className="flex items-center gap-2 rounded-lg bg-neutral-50 px-3 py-2 text-[11px] text-neutral-500">
            <Calculator className="h-3.5 w-3.5 shrink-0" />
            Igual que el Excel: las devoluciones se restan del inventario.
          </div>

          <Button type="submit" className="w-full" disabled={saving}>
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <ArrowLeftRight className="h-4 w-4" />
            )}
            Guardar devolución
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
