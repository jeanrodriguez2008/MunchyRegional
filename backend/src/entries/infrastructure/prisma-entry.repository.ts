import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../shared/infrastructure/prisma/prisma.service';
import { EntryRepository, type EntryFilters } from '../application/ports/entry.repository';
import type { CreateEntryData } from '../domain/entry';
import { toDomainEntry, toEntryCreateData, toEntryWhere } from './entry.mapper';

@Injectable()
export class PrismaEntryRepository implements EntryRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findMany(filters: EntryFilters) {
    const where = toEntryWhere(filters);
    const [records, total] = await Promise.all([
      this.prisma.entry.findMany({
        where,
        include: { product: true, sourceWarehouse: true, targetWarehouse: true },
        orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
        skip: (filters.page - 1) * filters.pageSize,
        take: filters.pageSize,
      }),
      this.prisma.entry.count({ where }),
    ]);
    return { items: records.map(toDomainEntry), total };
  }

  async create(data: CreateEntryData & { importBatchId?: string | null }) {
    const record = await this.prisma.entry.create({
      data: toEntryCreateData(data),
      include: { product: true, sourceWarehouse: true, targetWarehouse: true },
    });
    return toDomainEntry(record);
  }

  async remove(id: string) {
    await this.prisma.entry.delete({ where: { id } });
  }

  async removeMany(ids: string[]) {
    const result = await this.prisma.entry.deleteMany({
      where: { id: { in: ids } },
    });
    return result.count;
  }

  async totalsByProduct(from?: Date, to?: Date) {
    const grouped = await this.prisma.entry.groupBy({
      by: ['productId'],
      where: from || to ? { date: { ...(from ? { gte: from } : {}), ...(to ? { lte: to } : {}) } } : undefined,
      _sum: { quantity: true },
    });
    return new Map(grouped.map((row) => [row.productId, row._sum.quantity ?? 0]));
  }
}
