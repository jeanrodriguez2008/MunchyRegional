import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../shared/infrastructure/prisma/prisma.service';
import { OpeningStockRepository } from '../application/ports/opening-stock.repository';
import type {
  OpeningStockDetail,
  OpeningStockInputLine,
  OpeningStockSummary,
} from '../domain/opening-stock';

type CountWithLines = {
  id: string;
  date: Date;
  label: string;
  source: string;
  notes: string | null;
  createdAt: Date;
  importBatchId: string | null;
  lines: { quantity: number; mangas: number }[];
};

type CountDetail = {
  id: string;
  date: Date;
  label: string;
  source: string;
  notes: string | null;
  createdAt: Date;
  importBatchId: string | null;
  lines: {
    id: string;
    productId: string;
    quantity: number;
    mangas: number;
    unit: string;
    rawQuantity: number;
    product: { code: string; description: string; unitsPerManga: number };
  }[];
};

function toSummary(count: CountWithLines): OpeningStockSummary {
  return {
    id: count.id,
    date: count.date,
    label: count.label,
    source: count.source,
    notes: count.notes,
    createdAt: count.createdAt,
    importBatchId: count.importBatchId,
    totalUnits: count.lines.reduce((sum, line) => sum + line.quantity, 0),
    totalMangas: count.lines.reduce((sum, line) => sum + line.mangas, 0),
    totalLines: count.lines.length,
  };
}

@Injectable()
export class PrismaOpeningStockRepository implements OpeningStockRepository {
  constructor(private readonly prisma: PrismaService) {}

  async list(): Promise<OpeningStockSummary[]> {
    const counts = await this.prisma.openingStock.findMany({
      orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
      include: { lines: { select: { quantity: true, mangas: true } } },
    });
    return counts.map(toSummary);
  }

  async findById(id: string): Promise<OpeningStockDetail | null> {
    const count = (await this.prisma.openingStock.findUnique({
      where: { id },
      include: {
        lines: {
          include: {
            product: { select: { code: true, description: true, unitsPerManga: true } },
          },
          orderBy: [{ product: { code: 'asc' } }],
        },
      },
    })) as CountDetail | null;

    if (!count) return null;

    return {
      ...toSummary(count),
      lines: count.lines.map((line) => ({
        id: line.id,
        productId: line.productId,
        productCode: line.product.code,
        productDescription: line.product.description,
        unitsPerManga: line.product.unitsPerManga,
        quantity: line.quantity,
        mangas: line.mangas,
        unit: line.unit,
        rawQuantity: line.rawQuantity,
      })),
    };
  }

  async findLatest(): Promise<OpeningStockSummary | null> {
    const count = await this.prisma.openingStock.findFirst({
      orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
      include: { lines: { select: { quantity: true, mangas: true } } },
    });
    return count ? toSummary(count) : null;
  }

  async create(data: {
    date: Date;
    label: string;
    source: string;
    notes: string | null;
    lines: OpeningStockInputLine[];
    importBatchId?: string | null;
  }): Promise<OpeningStockSummary> {
    const count = await this.prisma.openingStock.create({
      data: {
        date: data.date,
        label: data.label,
        source: data.source,
        notes: data.notes,
        importBatchId: data.importBatchId ?? null,
        lines: {
          createMany: {
            data: data.lines.map((line) => ({
              productId: line.productId,
              quantity: line.quantity,
              mangas: line.mangas,
              unit: line.unit,
              rawQuantity: line.rawQuantity,
            })),
          },
        },
      },
      include: { lines: { select: { quantity: true, mangas: true } } },
    });
    return toSummary(count);
  }

  async remove(id: string): Promise<void> {
    await this.prisma.openingStock.delete({ where: { id } });
  }

  async totalsByProduct(openingStockId: string): Promise<Map<string, number>> {
    const grouped = await this.prisma.openingStockLine.groupBy({
      by: ['productId'],
      where: { openingStockId },
      _sum: { quantity: true },
    });
    return new Map(grouped.map((row) => [row.productId, row._sum.quantity ?? 0]));
  }
}
