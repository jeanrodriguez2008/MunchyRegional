import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../shared/infrastructure/prisma/prisma.service';
import {
  BillingRepository,
  type ReconciliationData,
  type SupplierInvoiceFilters,
} from '../application/ports/billing.repository';
import type { CreateSupplierInvoiceData } from '../domain/supplier-invoice';
import {
  toDomainSupplierInvoice,
  toSupplierInvoiceCreateData,
  toSupplierInvoiceWhere,
} from './billing.mapper';

/** Estados de salida excluidos del vendido (mismo criterio que el resumen). */
const ANULADO_SALE = ['Anulado', 'ANULADO', 'anulado'];
/** Facturas de Munchy anuladas no cuentan como facturado. */
const ANULADA_INVOICE = ['ANULADA', 'Anulada', 'anulada'];

@Injectable()
export class PrismaBillingRepository implements BillingRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findManyInvoices(filters: SupplierInvoiceFilters) {
    const where = toSupplierInvoiceWhere(filters);
    const [records, total] = await Promise.all([
      this.prisma.supplierInvoice.findMany({
        where,
        include: { lines: { include: { product: true } } },
        orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
        skip: (filters.page - 1) * filters.pageSize,
        take: filters.pageSize,
      }),
      this.prisma.supplierInvoice.count({ where }),
    ]);
    return { items: records.map(toDomainSupplierInvoice), total };
  }

  async findInvoiceById(id: string) {
    const record = await this.prisma.supplierInvoice.findUnique({
      where: { id },
      include: { lines: { include: { product: true } } },
    });
    return record ? toDomainSupplierInvoice(record) : null;
  }

  async findActiveInvoiceByNumber(supplier: string, number: string) {
    const record = await this.prisma.supplierInvoice.findFirst({
      where: {
        supplier: supplier.trim().toUpperCase(),
        number: number.trim(),
        status: { notIn: ANULADA_INVOICE },
      },
      include: { lines: { include: { product: true } } },
      orderBy: { createdAt: 'desc' },
    });
    return record ? toDomainSupplierInvoice(record) : null;
  }

  async createInvoice(data: CreateSupplierInvoiceData) {
    const record = await this.prisma.supplierInvoice.create({
      data: toSupplierInvoiceCreateData(data),
      include: { lines: { include: { product: true } } },
    });
    return toDomainSupplierInvoice(record);
  }

  async annulInvoice(id: string, reason: string, username: string) {
    const record = await this.prisma.supplierInvoice.update({
      where: { id },
      data: {
        status: 'ANULADA',
        annulReason: reason.trim(),
        annulledAt: new Date(),
        annulledBy: username,
      },
      include: { lines: { include: { product: true } } },
    });
    return toDomainSupplierInvoice(record);
  }

  async removeInvoice(id: string) {
    // Las líneas se eliminan en cascada desde el esquema.
    await this.prisma.supplierInvoice.delete({ where: { id } });
  }

  async reconciliationData(): Promise<ReconciliationData> {
    const [entryGroups, withoutOc, sales, supplierLines] = await Promise.all([
      this.prisma.entry.groupBy({
        by: ['oc', 'productId'],
        where: { oc: { not: null } },
        _sum: { quantity: true },
        _min: { date: true },
      }),
      this.prisma.entry.aggregate({
        where: { OR: [{ oc: null }, { oc: '' }] },
        _sum: { quantity: true },
      }),
      this.prisma.invoiceLine.findMany({
        where: { status: { notIn: ANULADO_SALE } },
        select: { id: true, date: true, productId: true, totalUnits: true, oc: true },
      }),
      this.prisma.supplierInvoiceLine.findMany({
        where: { supplierInvoice: { status: { notIn: ANULADA_INVOICE } } },
        select: {
          supplierInvoiceId: true,
          oc: true,
          productId: true,
          quantity: true,
          amount: true,
          supplierInvoice: { select: { number: true, date: true, createdAt: true } },
        },
      }),
    ]);

    return {
      receipts: entryGroups
        .filter((row) => row.oc && row.oc.trim())
        .map((row) => ({
          oc: row.oc as string,
          productId: row.productId,
          units: row._sum.quantity ?? 0,
          date: row._min.date ?? new Date(0),
        })),
      sales: sales.map((row) => ({
        id: row.id,
        date: row.date,
        productId: row.productId,
        units: row.totalUnits,
        manualOc: row.oc?.trim() || null,
      })),
      supplierLines: supplierLines.map((row) => ({
        invoiceId: row.supplierInvoiceId,
        number: row.supplierInvoice.number,
        date: row.supplierInvoice.date,
        createdAt: row.supplierInvoice.createdAt,
        oc: row.oc,
        productId: row.productId,
        units: row.quantity,
        amount: row.amount,
      })),
      entriesWithoutOcUnits: withoutOc._sum.quantity ?? 0,
    };
  }

  async ocOptions() {
    const [entryOcs, lineOcs] = await Promise.all([
      this.prisma.entry.groupBy({ by: ['oc'], where: { oc: { not: null } } }),
      this.prisma.supplierInvoiceLine.groupBy({ by: ['oc'] }),
    ]);
    const options = new Set<string>();
    for (const row of entryOcs) if (row.oc?.trim()) options.add(row.oc.trim());
    for (const row of lineOcs) if (row.oc?.trim()) options.add(row.oc.trim());
    return [...options].sort((a, b) => a.localeCompare(b));
  }
}
