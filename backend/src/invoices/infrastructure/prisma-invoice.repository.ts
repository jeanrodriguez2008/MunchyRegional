import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../shared/infrastructure/prisma/prisma.service';
import { InvoiceRepository, type InvoiceFilters } from '../application/ports/invoice.repository';
import type { CreateInvoiceData } from '../domain/invoice';
import { toDomainInvoice, toInvoiceCreateData, toInvoiceWhere } from './invoice.mapper';

@Injectable()
export class PrismaInvoiceRepository implements InvoiceRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findMany(filters: InvoiceFilters) {
    const where = toInvoiceWhere(filters);
    const [records, total] = await Promise.all([
      this.prisma.invoiceLine.findMany({
        where,
        include: { product: true, warehouse: true },
        orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
        skip: (filters.page - 1) * filters.pageSize,
        take: filters.pageSize,
      }),
      this.prisma.invoiceLine.count({ where }),
    ]);
    return { items: records.map(toDomainInvoice), total };
  }

  async create(data: CreateInvoiceData & { importBatchId?: string | null }) {
    const record = await this.prisma.invoiceLine.create({
      data: toInvoiceCreateData(data),
      include: { product: true, warehouse: true },
    });
    return toDomainInvoice(record);
  }

  async remove(id: string) {
    await this.prisma.invoiceLine.delete({ where: { id } });
  }

  async removeMany(ids: string[]) {
    const result = await this.prisma.invoiceLine.deleteMany({
      where: { id: { in: ids } },
    });
    return result.count;
  }

  async totalsByProduct(from?: Date, to?: Date) {
    const grouped = await this.prisma.invoiceLine.groupBy({
      by: ['productId'],
      where: {
        status: { notIn: ['Anulado', 'ANULADO', 'anulado'] },
        ...(from || to
          ? { date: { ...(from ? { gte: from } : {}), ...(to ? { lte: to } : {}) } }
          : {}),
      },
      _sum: { totalUnits: true },
    });
    return new Map(grouped.map((row) => [row.productId, row._sum.totalUnits ?? 0]));
  }
}
