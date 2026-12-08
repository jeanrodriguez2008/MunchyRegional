'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Calculator, Loader2, PackagePlus, Plus, Trash2 } from 'lucide-react';
import { useRef, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Field, Input, Select, Textarea } from '@/components/ui/field';
import { ApiError, api } from '@/lib/api';
import { formatNumber, todayIso } from '@/lib/format';
import { productUnitOptions, unitFactor } from '@/lib/inventory';
import type { Product } from '@/lib/types';
import { entryBatchSchema, type EntryFormValues } from '../_schemas/entry';
import { createEntry } from '../_services/entries';

const emptyItem = {
  productId: '',
  unit: 'CJA',
  quantity: '',
};

const emptyForm = {
  date: todayIso(),
  oc: '',
  notes: '',
  items: [{ id: 1, ...emptyItem }],
};

export function EntryForm() {
  const queryClient = useQueryClient();
  const [form, setForm] = useState(emptyForm);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const nextItemId = useRef(2);

  const productsQuery = useQuery({
    queryKey: ['products'],
    queryFn: () => api.get<Product[]>('/products'),
  });

  const products = productsQuery.data ?? [];
  const totalUnits = form.items.reduce((total, item) => {
    const product = products.find((option) => option.id === item.productId);
    const factor = unitFactor(product, item.unit);
    const raw = Number(item.quantity) || 0;
    return total + (factor && raw > 0 ? Math.round(raw * factor.factor) : 0);
  }, 0);

  function update<K extends 'date' | 'oc' | 'notes'>(key: K, value: string) {
    setForm((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: '' }));
  }

  function updateItem(
    id: number,
    key: keyof typeof emptyItem,
    value: string,
  ) {
    setForm((current) => ({
      ...current,
      items: current.items.map((item) => {
        if (item.id !== id) return item;
        if (key === 'productId') {
          const product = products.find((option) => option.id === value);
          return {
            ...item,
            productId: value,
            unit: product ? 'CJA' : 'CJA',
          };
        }
        return { ...item, [key]: value };
      }),
    }));
    setErrors((current) => ({ ...current, [`items.${id}.${key}`]: '' }));
  }

  function addItem() {
    setForm((current) => ({
      ...current,
      items: [...current.items, { id: nextItemId.current++, ...emptyItem }],
    }));
  }

  function removeItem(id: number) {
    setForm((current) => ({
      ...current,
      items: current.items.filter((item) => item.id !== id),
    }));
    setErrors((current) => {
      const next = { ...current };
      Object.keys(next).forEach((key) => {
        if (key.startsWith(`items.${id}.`)) delete next[key];
      });
      return next;
    });
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const parsed = entryBatchSchema.safeParse({
      date: form.date,
      oc: form.oc,
      notes: form.notes,
      items: form.items.map(({ productId, unit, quantity }) => ({
        productId,
        unit,
        quantity,
      })),
    });
    if (!parsed.success) {
      const fieldErrors: Record<string, string> = {};
      parsed.error.issues.forEach((issue) => {
        if (issue.path[0] === 'items' && typeof issue.path[1] === 'number') {
          const item = form.items[issue.path[1]];
          const field = issue.path[2];
          if (item && typeof field === 'string') {
            fieldErrors[`items.${item.id}.${field}`] = issue.message;
            return;
          }
        }
        fieldErrors[String(issue.path[0])] = issue.message;
      });
      setErrors(fieldErrors);
      return;
    }

    setSaving(true);
    let savedCount = 0;
    let submissionError: unknown;
    try {
      for (const item of parsed.data.items) {
        const values: EntryFormValues = {
          date: parsed.data.date,
          oc: parsed.data.oc,
          notes: parsed.data.notes,
          ...item,
        };
        await createEntry(values);
        savedCount += 1;
      }
    } catch (error) {
      submissionError = error;
    }

    if (savedCount === parsed.data.items.length) {
      toast.success(
        savedCount === 1
          ? 'Entrada registrada correctamente.'
          : `Se registraron ${savedCount} artículos correctamente.`,
      );
      setForm({
        ...emptyForm,
        date: form.date,
        items: [{ id: nextItemId.current++, ...emptyItem }],
      });
      setErrors({});
    } else if (savedCount > 0) {
      setForm((current) => ({
        ...current,
        items: current.items.slice(savedCount),
      }));
      setErrors({});
      const reason =
        submissionError instanceof ApiError
          ? submissionError.message
          : 'No se pudo guardar el siguiente artículo.';
      toast.error(
        `Se registraron ${savedCount} de ${parsed.data.items.length} artículos. Los restantes siguen en el formulario. ${reason}`,
      );
    } else if (submissionError) {
      toast.error(
        submissionError instanceof ApiError
          ? submissionError.message
          : 'No se pudo guardar la entrada.',
      );
    }

    if (savedCount > 0) {
      try {
        await queryClient.invalidateQueries({ queryKey: ['entries'] });
        await queryClient.invalidateQueries({ queryKey: ['summary'] });
      } catch {
        toast.error('Las entradas se guardaron, pero no se pudo actualizar la vista.');
      }
    }
    setSaving(false);
  }

  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle className="flex items-center gap-2">
            <PackagePlus className="h-4 w-4 text-brand-600" /> Registrar despacho
          </CardTitle>
          <CardDescription>Suma cajas/mangas al inventario en consignación.</CardDescription>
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
                disabled={saving}
                required
              />
              {errors.date ? <p className="mt-1 text-[11px] text-red-600">{errors.date}</p> : null}
            </Field>
            <Field label="O/C">
              <Input
                value={form.oc}
                onChange={(event) => update('oc', event.target.value)}
                placeholder="Orden de compra"
                disabled={saving}
              />
            </Field>
          </div>

          <div className="space-y-3">
            {form.items.map((item, index) => {
              const product = products.find((option) => option.id === item.productId);
              return (
                <div key={item.id} className="space-y-3 rounded-lg border border-neutral-200 p-3">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-medium text-neutral-800">Artículo {index + 1}</p>
                    {form.items.length > 1 ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={`Quitar artículo ${index + 1}`}
                        onClick={() => removeItem(item.id)}
                        disabled={saving}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    ) : null}
                  </div>

                  <Field label="Producto">
                    <Select
                      value={item.productId}
                      onChange={(event) =>
                        updateItem(item.id, 'productId', event.target.value)
                      }
                      disabled={saving}
                      required
                    >
                      <option value="">Selecciona un producto…</option>
                      {products.map((option) => (
                        <option key={option.id} value={option.id}>
                          {option.code} · {option.description}
                        </option>
                      ))}
                    </Select>
                    {errors[`items.${item.id}.productId`] ? (
                      <p className="mt-1 text-[11px] text-red-600">
                        {errors[`items.${item.id}.productId`]}
                      </p>
                    ) : null}
                  </Field>

                  <div className="grid grid-cols-2 gap-3">
                    <Field label="Unidad de medida">
                      <Select
                        value={item.unit}
                        onChange={(event) =>
                          updateItem(item.id, 'unit', event.target.value)
                        }
                        disabled={saving}
                      >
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
                        value={item.quantity}
                        onChange={(event) =>
                          updateItem(item.id, 'quantity', event.target.value)
                        }
                        disabled={saving}
                        placeholder="0"
                        required
                      />
                      {errors[`items.${item.id}.quantity`] ? (
                        <p className="mt-1 text-[11px] text-red-600">
                          {errors[`items.${item.id}.quantity`]}
                        </p>
                      ) : null}
                    </Field>
                  </div>
                </div>
              );
            })}
          </div>

          <Button
            type="button"
            variant="secondary"
            className="w-full"
            onClick={addItem}
            disabled={saving}
          >
            <Plus className="h-4 w-4" /> Agregar artículo
          </Button>

          <div className="flex items-center justify-between rounded-lg border border-brand-200 bg-brand-50/70 px-3 py-2">
            <span className="flex items-center gap-1.5 text-[11px] font-medium text-brand-800">
              <Calculator className="h-3.5 w-3.5" /> Total en unidades
            </span>
            <span className="font-mono text-sm font-semibold text-brand-800">
              {formatNumber(totalUnits)}
            </span>
          </div>

          <Field label="Notas (opcional)">
            <Textarea
              value={form.notes}
              onChange={(event) => update('notes', event.target.value)}
              placeholder="Observaciones de la recepción"
              className="min-h-16"
              disabled={saving}
            />
          </Field>

          <Button type="submit" className="w-full" disabled={saving}>
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <PackagePlus className="h-4 w-4" />}
            Guardar despacho
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
