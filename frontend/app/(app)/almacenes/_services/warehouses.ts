import { api } from '@/lib/api';
import type { Warehouse } from '@/lib/types';
import type { WarehouseFormValues } from '../_schemas/warehouse';

export function listWarehouses() {
  return api.get<Warehouse[]>('/warehouses');
}

export function createWarehouse(values: WarehouseFormValues) {
  return api.post<Warehouse>('/warehouses', values);
}

export function updateWarehouse(id: string, values: Partial<WarehouseFormValues>) {
  return api.patch<Warehouse>(`/warehouses/${id}`, values);
}

export function deleteWarehouse(id: string) {
  return api.delete<{ deleted: boolean }>(`/warehouses/${id}`);
}
