'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Loader2, Pencil, Plus, Search, Store, Trash2 } from 'lucide-react';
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
import { Field, Input, Select } from '@/components/ui/field';
import { Table, TBody, TD, TH, THead, TR, TableWrap } from '@/components/ui/table';
import { ApiError } from '@/lib/api';
import { formatNumber } from '@/lib/format';
import type { Warehouse } from '@/lib/types';
import { usePagination } from '@/lib/use-pagination';
import { warehouseSchema, type WarehouseFormValues } from '../_schemas/warehouse';
import {
  createWarehouse,
  deleteWarehouse,
  listWarehouses,
  updateWarehouse,
} from '../_services/warehouses';

const emptyForm = {
  code: '',
  name: '',
  kind: 'REGIONAL' as 'REGIONAL' | 'MUNCHY' | 'OTRO',
  active: true,
};

export function WarehousesClient() {
  const queryClient = useQueryClient();
  const confirm = useConfirm();
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Warehouse | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const warehousesQuery = useQuery({
    queryKey: ['warehouses'],
    queryFn: listWarehouses,
  });

  const rows = useMemo(() => {
    const term = search.trim().toLowerCase();
    const warehouses = warehousesQuery.data ?? [];
    if (!term) return warehouses;
    return warehouses.filter(
      (warehouse) =>
        warehouse.code.toLowerCase().includes(term) ||
        warehouse.name.toLowerCase().includes(term),
    );
  }, [warehousesQuery.data, search]);

  const pagination = usePagination(rows);

  function openCreate() {
    setEditing(null);
    setForm(emptyForm);
    setErrors({});
    setOpen(true);
  }

  function openEdit(warehouse: Warehouse) {
    setEditing(warehouse);
    setForm({
      code: warehouse.code,
      name: warehouse.name,
      kind: (warehouse.kind as 'REGIONAL' | 'MUNCHY' | 'OTRO') ?? 'REGIONAL',
      active: warehouse.active,
    });
    setErrors({});
    setOpen(true);
  }

  async function save() {
    const parsed = warehouseSchema.safeParse(form);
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
        await updateWarehouse(editing.id, parsed.data as WarehouseFormValues);
        toast.success('Almacén actualizado.');
      } else {
        await createWarehouse(parsed.data as WarehouseFormValues);
        toast.success('Almacén creado.');
      }
      setOpen(false);
      await queryClient.invalidateQueries({ queryKey: ['warehouses'] });
    } catch (error) {
      toast.error(
        error instanceof ApiError ? error.message : 'No se pudo guardar el almacén.',
      );
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(warehouse: Warehouse) {
    try {
      await updateWarehouse(warehouse.id, { active: !warehouse.active });
      toast.success(warehouse.active ? 'Almacén desactivado.' : 'Almacén activado.');
      await queryClient.invalidateQueries({ queryKey: ['warehouses'] });
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : 'No se pudo actualizar.');
    }
  }

  async function remove(warehouse: Warehouse) {
    const accepted = await confirm({
      title: 'Eliminar almacén',
      message: `${warehouse.code} · ${warehouse.name}`,
      detail:
        'Esta acción no se puede deshacer. Verifica que el almacén no tenga inventario ni movimientos asociados.',
      confirmLabel: 'Eliminar almacén',
      tone: 'danger',
      icon: Trash2,
    });
    if (!accepted) return;
    setDeletingId(warehouse.id);
    try {
      await deleteWarehouse(warehouse.id);
      toast.success('Almacén eliminado.');
      await queryClient.invalidateQueries({ queryKey: ['warehouses'] });
    } catch (error) {
      toast.error(
        error instanceof ApiError ? error.message : 'No se pudo eliminar el almacén.',
      );
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div>
      <PageHeader
        eyebrow="Configuración"
        title="Almacenes"
        description="Depósitos Munchy y el depósito en consignación PT-REGIONA. La toma física y los movimientos se registran por almacén."
        icon={Store}
        actions={
          <Button variant="brand" onClick={openCreate}>
            <Plus className="h-4 w-4" /> Nuevo almacén
          </Button>
        }
      />

      <Card>
        <CardHeader className="flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle>Almacenes</CardTitle>
            <CardDescription>
              {formatNumber(warehousesQuery.data?.length ?? 0)} configurados.
            </CardDescription>
          </div>
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-400" />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Buscar código o nombre"
              className="h-9 w-full pl-8 text-xs sm:w-[260px]"
            />
          </div>
        </CardHeader>

        {warehousesQuery.isLoading ? (
          <div className="flex items-center justify-center gap-2 py-16 text-sm text-neutral-500">
            <Loader2 className="h-4 w-4 animate-spin" /> Cargando almacenes…
          </div>
        ) : warehousesQuery.isError ? (
          <div className="px-5 py-10 text-center text-sm text-red-600">
            {warehousesQuery.error instanceof ApiError
              ? warehousesQuery.error.message
              : 'No se pudieron cargar los almacenes.'}
          </div>
        ) : !rows.length ? (
          <EmptyState
            icon={Store}
            title="Sin almacenes"
            description="Crea el primer almacén para registrar inventario y salidas."
            action={
              <Button variant="brand" size="sm" onClick={openCreate}>
                <Plus className="h-3.5 w-3.5" /> Nuevo almacén
              </Button>
            }
          />
        ) : (
          <TableWrap className="rounded-none border-x-0 border-b-0">
            <Table>
              <THead>
                <TR>
                  <TH>Código</TH>
                  <TH>Nombre</TH>
                  <TH>Tipo</TH>
                  <TH>Estado</TH>
                  <TH />
                </TR>
              </THead>
              <TBody>
                {pagination.items.map((warehouse) => (
                  <TR key={warehouse.id}>
                    <TD className="font-mono text-xs font-medium">{warehouse.code}</TD>
                    <TD className="max-w-[420px] truncate text-xs">{warehouse.name}</TD>
                    <TD>
                      <Badge
                        variant={
                          warehouse.kind === 'MUNCHY'
                            ? 'brand'
                            : warehouse.kind === 'REGIONAL'
                              ? 'info'
                              : 'neutral'
                        }
                      >
                        {warehouse.kind}
                      </Badge>
                    </TD>
                    <TD>
                      <button onClick={() => void toggleActive(warehouse)}>
                        <Badge variant={warehouse.active ? 'success' : 'neutral'}>
                          {warehouse.active ? 'Activo' : 'Inactivo'}
                        </Badge>
                      </button>
                    </TD>
                    <TD>
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => openEdit(warehouse)}
                          aria-label="Editar almacén"
                        >
                          <Pencil className="h-3.5 w-3.5 text-neutral-400" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => void remove(warehouse)}
                          disabled={deletingId === warehouse.id}
                          aria-label="Eliminar almacén"
                        >
                          {deletingId === warehouse.id ? (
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
        title={editing ? 'Editar almacén' : 'Nuevo almacén'}
        description="Usa el mismo código que aparece en los Excel de inventario y facturación."
        footer={
          <>
            <Button variant="secondary" size="sm" onClick={() => setOpen(false)}>
              Cancelar
            </Button>
            <Button size="sm" onClick={save} disabled={saving}>
              {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
              {editing ? 'Guardar cambios' : 'Crear almacén'}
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
                placeholder="PT-REGIONA"
              />
              {errors.code ? <p className="mt-1 text-[11px] text-red-600">{errors.code}</p> : null}
            </Field>
            <Field label="Tipo">
              <Select
                value={form.kind}
                onChange={(event) =>
                  setForm({
                    ...form,
                    kind: event.target.value as 'REGIONAL' | 'MUNCHY' | 'OTRO',
                  })
                }
              >
                <option value="VD">VD · Vehículo de venta</option>
                <option value="AUTOVENTA">AUTOVENTA · Autoventa</option>
                <option value="OTRO">OTRO · Depósito</option>
              </Select>
            </Field>
          </div>
          <Field label="Nombre">
            <Input
              value={form.name}
              onChange={(event) => setForm({ ...form, name: event.target.value })}
              placeholder="Depósito en consignación Regional"
            />
            {errors.name ? <p className="mt-1 text-[11px] text-red-600">{errors.name}</p> : null}
          </Field>
          <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-neutral-200 px-3 py-2.5 text-xs text-neutral-600">
            <input
              type="checkbox"
              checked={form.active}
              onChange={(event) => setForm({ ...form, active: event.target.checked })}
              className="h-3.5 w-3.5 accent-brand-500"
            />
            Almacén activo
          </label>
        </div>
      </Dialog>
    </div>
  );
}
