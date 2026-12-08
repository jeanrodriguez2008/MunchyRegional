import type { Prisma } from '@prisma/client';
import {
  SupplierInvoice,
  type CreateSupplierInvoiceData,
} from '../domain/supplier-invoice';
import type { SupplierInvoiceFilters } from '../application/ports/billing.repository';

export type SupplierInvoiceWithLines = Prisma.SupplierInvoiceGetPayload<{
  include: { lines: { include: { product: true } } };
}>;

export function toDomainSupplierInvoice(record: SupplierInvoiceWithLines): SupplierInvoice {
  return new SupplierInvoice({
    id: record.id,
    supplier: record.supplier,
    number: record.number,
    date: record.date,
    periodFrom: record.periodFrom,
    periodTo: record.periodTo,
    status: record.status,
    notes: record.notes,
    annulReason: record.annulReason,
    annulledAt: record.annulledAt,
    annulledBy: record.annulledBy,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
    lines: record.lines.map((line) => ({
      id: line.id,
      oc: line.oc,
      productId: line.productId,
      productCode: line.product.code,
      productDescription: line.product.description,
      quantity: line.quantity,
      unit: line.unit,
      rawQuantity: line.rawQuantity,
      amount: line.amount,
    })),
  });
}

export function toSupplierInvoiceWhere(filters: SupplierInvoiceFilters): Prisma.SupplierInvoiceWhereInput {
  const term = filters.search?.trim();
  return {
    ...(filters.status ? { status: filters.status } : {}),
    ...(filters.from || filters.to
      ? { date: { ...(filters.from ? { gte: filters.from } : {}), ...(filters.to ? { lte: filters.to } : {}) } }
      : {}),
    ...(term
      ? {
          OR: [
            { number: { contains: term } },
            { supplier: { contains: term } },
            { notes: { contains: term } },
            { lines: { some: { oc: { contains: term } } } },
          ],
        }
      : {}),
  };
}

export function toSupplierInvoiceCreateData(data: CreateSupplierInvoiceData) {
  return {
    supplier: (data.supplier ?? 'MUNCHY').trim().toUpperCase() || 'MUNCHY',
    number: data.number.trim(),
    date: data.date,
    periodFrom: data.periodFrom ?? null,
    periodTo: data.periodTo ?? null,
    status: data.status?.trim() || 'ACTIVA',
    notes: data.notes?.trim() || null,
    annulReason: null,
    annulledAt: null,
    annulledBy: null,
    lines: {
      create: data.lines.map((line) => ({
        oc: line.oc.trim(),
        productId: line.productId,
        quantity: line.quantity,
        unit: line.unit,
        rawQuantity: line.rawQuantity,
        amount: line.amount,
      })),
    },
  };
}
