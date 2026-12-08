import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../shared/infrastructure/prisma/prisma.service';
import { ReturnRepository, type ReturnFilters } from '../application/ports/return.repository';
import type { CreateReturnData } from '../domain/return';
import { toDomainReturn, toReturnCreateData, toReturnWhere } from './return.mapper';

@Injectable()
export class PrismaReturnRepository implements ReturnRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findMany(filters: ReturnFilters) {
    const where = toReturnWhere(filters);
    const [records, total] = await Promise.all([
      this.prisma.returnLine.findMany({
        where,
        include: { product: true, sourceWarehouse: true, targetWarehouse: true },
        orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
        skip: (filters.page - 1) * filters.pageSize,
        take: filters.pageSize,
      }),
      this.prisma.returnLine.count({ where }),
    ]);
    return { items: records.map(toDomainReturn), total };
  }

  async create(data: CreateReturnData & { importBatchId?: string | null }) {
    const record = await this.prisma.returnLine.create({
      data: toReturnCreateData(data),
      include: { product: true, sourceWarehouse: true, targetWarehouse: true },
    });
    return toDomainReturn(record);
  }

  async remove(id: string) {
    await this.prisma.returnLine.delete({ where: { id } });
  }

  async removeMany(ids: string[]) {
    const result = await this.prisma.returnLine.deleteMany({
      where: { id: { in: ids } },
    });
    return result.count;
  }

  async totalsByProduct(from?: Date, to?: Date) {
    const grouped = await this.prisma.returnLine.groupBy({
      by: ['productId'],
      where: from || to ? { date: { ...(from ? { gte: from } : {}), ...(to ? { lte: to } : {}) } } : undefined,
      _sum: { quantity: true },
    });
    return new Map(grouped.map((row) => [row.productId, row._sum.quantity ?? 0]));
  }
}
