'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ClipboardList,
  Loader2,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { EmptyState } from '@/components/empty-state';
import { PageHeader } from '@/components/page-header';
import { Pagination } from '@/components/pagination';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useConfirm } from '@/components/ui/confirm-provider';
import { Dialog } from '@/components/ui/dialog';
import { Field, Input } from '@/components/ui/field';
import { Table, TBody, TD, TH, THead, TR, TableWrap } from '@/components/ui/table';
import { ApiError } from '@/lib/api';
import { formatNumber } from '@/lib/format';
import type { Product } from '@/lib/types';
import { usePagination } from '@/lib/use-pagination';
import { productSchema, type ProductFormValues } from '../_schemas/product';
import {
  createProduct,
  deleteProduct,
  listProducts,
  updateProduct,
} from '../_services/products';

const emptyForm = {
  code: '',
  description: '',
  unitsPerBox: '1',
  mangasPerBox: '1',
  unitsPerManga: '1',
  displayUnit: 'MANGA',
  active: true,
};

export function ProductsClient() {
  const queryClient = useQueryClient();
  const confirm = useConfirm();
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const productsQuery = useQuery({
    queryKey: ['products'],
    queryFn: listProducts,
  });

  const rows = useMemo(() => {
    const term = search.trim().toLowerCase();
    const products = productsQuery.data ?? [];
    if (!term) return products;
    return products.filter(
      (product) =>
        product.code.toLowerCase().includes(term) ||
        product.description.toLowerCase().includes(term),
    );
  }, [productsQuery.data, search]);

  const pagination = usePagination(rows);

  function openCreate() {
    setEditing(null);
    setForm(emptyForm);
    setErrors({});
    setOpen(true);
  }

  function openEdit(product: Product) {
    setEditing(product);
    setForm({
      code: product.code,
      description: product.description,
      unitsPerBox: String(product.unitsPerBox),
      mangasPerBox: String(product.mangasPerBox),
      unitsPerManga: String(product.unitsPerManga),
      displayUnit: product.displayUnit,
      active: product.active,
    });
    setErrors({});
    setOpen(true);
  }

  async function save() {
    const parsed = productSchema.safeParse(form);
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
      if (editing) {
        await updateProduct(editing.id, parsed.data as ProductFormValues);
        toast.success('Producto actualizado.');
      } else {
        await createProduct(parsed.data as ProductFormValues);
        toast.success('Producto creado.');
      }
      setOpen(false);
      await queryClient.invalidateQueries({ queryKey: ['products'] });
      await queryClient.invalidateQueries({ queryKey: ['summary'] });
    } catch (error) {
      toast.error(
        error instanceof ApiError ? error.message : 'No se pudo guardar el producto.',
      );
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(product: Product) {
    try {
      await updateProduct(product.id, { active: !product.active });
      toast.success(product.active ? 'Producto desactivado.' : 'Producto activado.');
      await queryClient.invalidateQueries({ queryKey: ['products'] });
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : 'No se pudo actualizar.');
    }
  }

  async function remove(product: Product) {
    const accepted = await confirm({
      title: 'Eliminar producto',
      message: `${product.code} · ${product.description}`,
      detail:
        'Esta acción no se puede deshacer. Verifica que el producto no tenga movimientos asociados.',
      confirmLabel: 'Eliminar producto',
      tone: 'danger',
      icon: Trash2,
    });
    if (!accepted) return;
    setDeletingId(product.id);
    try {
      await deleteProduct(product.id);
      toast.success('Producto eliminado.');
      await queryClient.invalidateQueries({ queryKey: ['products'] });
    } catch (error) {
      toast.error(
        error instanceof ApiError
          ? error.message
          : 'No se pudo eliminar el producto.',
      );
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div>
      <PageHeader
        eyebrow="Configuración"
        title="Productos"
        description="Catálogo de artículos y equivalencias de empaque. Caja, manga y unidad definen cómo se convierten las cargas."
        icon={ClipboardList}
        actions={
          <Button variant="brand" onClick={openCreate}>
            <Plus className="h-4 w-4" /> Nuevo producto
          </Button>
        }
      />

      <Card>
        <CardHeader className="flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle>Catálogo</CardTitle>
            <CardDescription>
              {formatNumber(productsQuery.data?.length ?? 0)} productos configurados.
            </CardDescription>
          </div>
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-400" />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Buscar código o descripción"
              className="h-9 w-full pl-8 text-xs sm:w-[260px]"
            />
          </div>
        </CardHeader>

        {productsQuery.isLoading ? (
          <div className="flex items-center justify-center gap-2 py-16 text-sm text-neutral-500">
            <Loader2 className="h-4 w-4 animate-spin" /> Cargando productos…
          </div>
        ) : productsQuery.isError ? (
          <div className="px-5 py-10 text-center text-sm text-red-600">
            {productsQuery.error instanceof ApiError
              ? productsQuery.error.message
              : 'No se pudieron cargar los productos.'}
          </div>
        ) : !rows.length ? (
          <EmptyState
            icon={ClipboardList}
            title="Sin productos"
            description="Crea el primer producto del catálogo para poder cargar movimientos."
            action={
              <Button variant="brand" size="sm" onClick={openCreate}>
                <Plus className="h-3.5 w-3.5" /> Nuevo producto
              </Button>
            }
          />
        ) : (
          <TableWrap className="rounded-none border-x-0 border-b-0">
            <Table>
              <THead>
                <TR>
                  <TH>Código</TH>
                  <TH>Descripción</TH>
                  <TH className="text-right">Und / caja</TH>
                  <TH className="text-right">Mangas / caja</TH>
                  <TH className="text-right">Und / manga</TH>
                  <TH>Estado</TH>
                  <TH />
                </TR>
              </THead>
              <TBody>
                {pagination.items.map((product) => (
                  <TR key={product.id}>
                    <TD className="font-mono text-xs font-medium">{product.code}</TD>
                    <TD className="max-w-[420px] truncate text-xs">{product.description}</TD>
                    <TD className="text-right font-mono text-xs">
                      {formatNumber(product.unitsPerBox)}
                    </TD>
                    <TD className="text-right font-mono text-xs">
                      {formatNumber(product.mangasPerBox)}
                    </TD>
                    <TD className="text-right font-mono text-xs">
                      {formatNumber(product.unitsPerManga)}
                    </TD>
                    <TD>
                      <button onClick={() => void toggleActive(product)}>
                        <Badge variant={product.active ? 'success' : 'neutral'}>
                          {product.active ? 'Activo' : 'Inactivo'}
                        </Badge>
                      </button>
                    </TD>
                    <TD>
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => openEdit(product)}
                          aria-label="Editar producto"
                        >
                          <Pencil className="h-3.5 w-3.5 text-neutral-400" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => void remove(product)}
                          disabled={deletingId === product.id}
                          aria-label="Eliminar producto"
                        >
                          {deletingId === product.id ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Trash2 className="h-3.5 w-3.5 text-neutral-400 hover:text-red-600" />
                          )}
                        </Button>
                      </div>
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

      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title={editing ? 'Editar producto' : 'Nuevo producto'}
        description="El código debe coincidir con el que usas en los Excel de cargas."
        footer={
          <>
            <Button variant="secondary" size="sm" onClick={() => setOpen(false)}>
              Cancelar
            </Button>
            <Button size="sm" onClick={save} disabled={saving}>
              {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
              {editing ? 'Guardar cambios' : 'Crear producto'}
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Código">
              <Input
                value={form.code}
                onChange={(event) => setForm({ ...form, code: event.target.value })}
                placeholder="410011201"
              />
              {errors.code ? <p className="mt-1 text-[11px] text-red-600">{errors.code}</p> : null}
            </Field>
            <Field label="Unidad de manga">
              <Input
                value={form.displayUnit}
                onChange={(event) => setForm({ ...form, displayUnit: event.target.value })}
                placeholder="MANGA"
              />
            </Field>
          </div>
          <Field label="Descripción">
            <Input
              value={form.description}
              onChange={(event) => setForm({ ...form, description: event.target.value })}
              placeholder="TIBU Y SU PANDILLA 100G 40 UND"
            />
            {errors.description ? (
              <p className="mt-1 text-[11px] text-red-600">{errors.description}</p>
            ) : null}
          </Field>
          <div className="grid grid-cols-3 gap-3">
            <Field label="Unidades por caja" hint="Se usa para convertir CJA a unidades.">
              <Input
                type="number"
                min="1"
                value={form.unitsPerBox}
                onChange={(event) => setForm({ ...form, unitsPerBox: event.target.value })}
              />
              {errors.unitsPerBox ? (
                <p className="mt-1 text-[11px] text-red-600">{errors.unitsPerBox}</p>
              ) : null}
            </Field>
            <Field label="Mangas por caja">
              <Input
                type="number"
                min="1"
                value={form.mangasPerBox}
                onChange={(event) => setForm({ ...form, mangasPerBox: event.target.value })}
              />
              {errors.mangasPerBox ? (
                <p className="mt-1 text-[11px] text-red-600">{errors.mangasPerBox}</p>
              ) : null}
            </Field>
            <Field label="Unidades por manga" hint="Mangas × und/manga debe ser igual a und/caja.">
              <Input
                type="number"
                min="1"
                value={form.unitsPerManga}
                onChange={(event) => setForm({ ...form, unitsPerManga: event.target.value })}
                placeholder="12"
              />
            </Field>
          </div>
          <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-neutral-200 px-3 py-2.5 text-xs text-neutral-600">
            <input
              type="checkbox"
              checked={form.active}
              onChange={(event) => setForm({ ...form, active: event.target.checked })}
              className="h-3.5 w-3.5 accent-brand-500"
            />
            Producto activo (disponible para nuevas cargas)
          </label>
        </div>
      </Dialog>
    </div>
  );
}
