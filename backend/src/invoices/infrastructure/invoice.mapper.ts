import type { Prisma } from '@prisma/client';
import { Invoice, type CreateInvoiceData } from '../domain/invoice';
import type { InvoiceFilters } from '../application/ports/invoice.repository';
import { dateRange } from '../../shared/application/date';

type InvoiceWithRelations = Prisma.InvoiceLineGetPayload<{
  include: { product: true; warehouse: true };
}>;

export function toDomainInvoice(record: InvoiceWithRelations): Invoice {
  return new Invoice({
    id: record.id,
    date: record.date,
    productId: record.productId,
    productCode: record.product.code,
    productDescription: record.product.description,
    unit: record.unit,
    quantity: record.quantity,
    totalUnits: record.totalUnits,
    client: record.client,
    docNumber: record.docNumber,
    transferNumber: record.transferNumber,
    route: record.route,
    warehouseId: record.warehouseId,
    warehouseCode: record.warehouse?.code ?? null,
    oc: record.oc,
    status: record.status,
    reason: record.reason,
    createdAt: record.createdAt,
  });
}

export function toInvoiceWhere(filters: InvoiceFilters): Prisma.InvoiceLineWhereInput {
  const term = filters.search?.trim();
  return {
    ...(filters.productId ? { productId: filters.productId } : {}),
    ...(filters.from || filters.to ? { date: dateRange(filters.from, filters.to) } : {}),
    ...(term
      ? {
          OR: [
            { client: { contains: term } },
            { docNumber: { contains: term } },
            { transferNumber: { contains: term } },
            { route: { contains: term } },
            { product: { code: { contains: term } } },
            { product: { description: { contains: term } } },
          ],
        }
      : {}),
  };
}

export function toInvoiceCreateData(
  data: CreateInvoiceData & { importBatchId?: string | null },
) {
  return {
    date: data.date,
    productId: data.productId,
    unit: data.unit,
    quantity: data.quantity,
    totalUnits: data.totalUnits,
    client: data.client ?? null,
    docNumber: data.docNumber ?? null,
    transferNumber: data.transferNumber ?? null,
    route: data.route ?? null,
    warehouseId: data.warehouseId ?? null,
    oc: data.oc ?? null,
    status: data.status ?? 'Contabilizado',
    reason: data.reason ?? null,
    importBatchId: data.importBatchId ?? null,
  };
}
