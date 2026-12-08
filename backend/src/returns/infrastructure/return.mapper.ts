import type { Prisma } from '@prisma/client';
import { Return, type CreateReturnData } from '../domain/return';
import type { ReturnFilters } from '../application/ports/return.repository';
import { dateRange } from '../../shared/application/date';

type ReturnWithRelations = Prisma.ReturnLineGetPayload<{
  include: {
    product: true;
    sourceWarehouse: true;
    targetWarehouse: true;
  };
}>;

export function toDomainReturn(record: ReturnWithRelations): Return {
  return new Return({
    id: record.id,
    date: record.date,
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
    reason: record.reason,
    createdAt: record.createdAt,
  });
}

export function toReturnWhere(filters: ReturnFilters): Prisma.ReturnLineWhereInput {
  const term = filters.search?.trim();
  return {
    ...(filters.productId ? { productId: filters.productId } : {}),
    ...(filters.from || filters.to ? { date: dateRange(filters.from, filters.to) } : {}),
    ...(term
      ? {
          OR: [
            { transferNumber: { contains: term } },
            { route: { contains: term } },
            { docNumber: { contains: term } },
            { driver: { contains: term } },
            { reason: { contains: term } },
            { product: { code: { contains: term } } },
            { product: { description: { contains: term } } },
          ],
        }
      : {}),
  };
}

export function toReturnCreateData(
  data: CreateReturnData & { importBatchId?: string | null },
) {
  return {
    date: data.date,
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
    reason: data.reason ?? null,
    importBatchId: data.importBatchId ?? null,
  };
}
