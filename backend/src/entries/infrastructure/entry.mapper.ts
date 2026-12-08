import type { Prisma } from '@prisma/client';
import { Entry, type CreateEntryData } from '../domain/entry';
import type { EntryFilters } from '../application/ports/entry.repository';
import { dateRange } from '../../shared/application/date';

type EntryWithProduct = Prisma.EntryGetPayload<{
  include: { product: true; sourceWarehouse: true; targetWarehouse: true };
}>;

export function toDomainEntry(record: EntryWithProduct): Entry {
  return new Entry({
    id: record.id,
    date: record.date,
    oc: record.oc,
    productId: record.productId,
    productCode: record.product.code,
    productDescription: record.product.description,
    quantity: record.quantity,
    mangas: record.mangas,
    unit: record.unit,
    rawQuantity: record.rawQuantity,
    sourceWarehouseId: record.sourceWarehouseId,
    sourceWarehouseCode: record.sourceWarehouse?.code ?? null,
    targetWarehouseId: record.targetWarehouseId,
    targetWarehouseCode: record.targetWarehouse?.code ?? null,
    route: record.route,
    docNumber: record.docNumber,
    transferNumber: record.transferNumber,
    driver: record.driver,
    notes: record.notes,
    createdAt: record.createdAt,
  });
}

export function toEntryWhere(filters: EntryFilters): Prisma.EntryWhereInput {
  const term = filters.search?.trim();
  return {
    ...(filters.productId ? { productId: filters.productId } : {}),
    ...(filters.from || filters.to ? { date: dateRange(filters.from, filters.to) } : {}),
    ...(term
      ? {
          OR: [
            { oc: { contains: term } },
            { docNumber: { contains: term } },
            { transferNumber: { contains: term } },
            { route: { contains: term } },
            { driver: { contains: term } },
            { product: { code: { contains: term } } },
            { product: { description: { contains: term } } },
          ],
        }
      : {}),
  };
}

export function toEntryCreateData(data: CreateEntryData & { importBatchId?: string | null }) {
  return {
    date: data.date,
    oc: data.oc ?? null,
    productId: data.productId,
    quantity: data.quantity,
    mangas: data.mangas,
    unit: data.unit,
    rawQuantity: data.rawQuantity,
    sourceWarehouseId: data.sourceWarehouseId ?? null,
    targetWarehouseId: data.targetWarehouseId ?? null,
    route: data.route ?? null,
    docNumber: data.docNumber ?? null,
    transferNumber: data.transferNumber ?? null,
    driver: data.driver ?? null,
    notes: data.notes ?? null,
    importBatchId: data.importBatchId ?? null,
  };
}
