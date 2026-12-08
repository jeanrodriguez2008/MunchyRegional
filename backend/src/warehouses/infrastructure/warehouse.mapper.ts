import type { Warehouse as PrismaWarehouse } from '@prisma/client';
import { Warehouse } from '../domain/warehouse';

export function toDomainWarehouse(record: PrismaWarehouse): Warehouse {
  return new Warehouse(record);
}

export function toWarehouseData(warehouse: Warehouse) {
  return {
    code: warehouse.code,
    name: warehouse.name,
    kind: warehouse.kind,
    active: warehouse.active,
  };
}
