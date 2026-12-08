import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../shared/infrastructure/prisma/prisma.service';
import { StockCountRepository, type WarehouseStock } from '../application/ports/stock-count.repository';
import type {
  StockCountDetail,
  StockCountInputLine,
  StockCountSummary,
} from '../domain/stock-count';

type CountWithLines = {
  id: string;
  date: Date;
  label: string;
  source: string;
  notes: string | null;
  createdAt: Date;
  importBatchId: string | null;
  lines: { quantity: number; warehouseId: string }[];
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
    warehouseId: string;
    quantity: number;
    mangas: number;
    unit: string;
    rawQuantity: number;
    product: { code: string; description: string };
    warehouse: { code: string; name: string };
  }[];
};

function toSummary(count: CountWithLines): StockCountSummary {
  const warehouses = new Set(count.lines.map((line) => line.warehouseId));
  return {
    id: count.id,
    date: count.date,
    label: count.label,
    source: count.source,
    notes: count.notes,
    createdAt: count.createdAt,
    importBatchId: count.importBatchId,
    totalUnits: count.lines.reduce((sum, line) => sum + line.quantity, 0),
    totalLines: count.lines.length,
    totalWarehouses: warehouses.size,
  };
}

@Injectable()
export class PrismaStockCountRepository implements StockCountRepository {
  constructor(private readonly prisma: PrismaService) {}

  async list(): Promise<StockCountSummary[]> {
    const counts = await this.prisma.stockCount.findMany({
      orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
      include: { lines: { select: { quantity: true, warehouseId: true } } },
    });
    return counts.map(toSummary);
  }

  async findById(id: string): Promise<StockCountDetail | null> {
    const count = (await this.prisma.stockCount.findUnique({
      where: { id },
      include: {
        lines: {
          include: {
            product: { select: { code: true, description: true } },
            warehouse: { select: { code: true, name: true } },
          },
          orderBy: [{ product: { code: 'asc' } }, { warehouse: { code: 'asc' } }],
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
        warehouseId: line.warehouseId,
        warehouseCode: line.warehouse.code,
        warehouseName: line.warehouse.name,
        quantity: line.quantity,
        mangas: line.mangas,
        unit: line.unit,
        rawQuantity: line.rawQuantity,
      })),
    };
  }

  async findLatest(): Promise<StockCountSummary | null> {
    const count = await this.prisma.stockCount.findFirst({
      orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
      include: { lines: { select: { quantity: true, warehouseId: true } } },
    });
    return count ? toSummary(count) : null;
  }

  async create(data: {
    date: Date;
    label: string;
    source: string;
    notes: string | null;
    lines: StockCountInputLine[];
    importBatchId?: string | null;
  }): Promise<StockCountSummary> {
    const count = await this.prisma.stockCount.create({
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
              warehouseId: line.warehouseId,
              quantity: line.quantity,
              mangas: line.mangas,
              unit: line.unit,
              rawQuantity: line.rawQuantity,
            })),
          },
        },
      },
      include: { lines: { select: { quantity: true, warehouseId: true } } },
    });
    return toSummary(count);
  }

  async remove(id: string): Promise<void> {
    await this.prisma.stockCount.delete({ where: { id } });
  }

  async totalsByProduct(stockCountId: string): Promise<Map<string, number>> {
    const grouped = await this.prisma.stockCountLine.groupBy({
      by: ['productId'],
      where: { stockCountId },
      _sum: { quantity: true },
    });
    return new Map(grouped.map((row) => [row.productId, row._sum.quantity ?? 0]));
  }

  async warehouseTotals(stockCountId: string): Promise<WarehouseStock[]> {
    const grouped = await this.prisma.stockCountLine.groupBy({
      by: ['warehouseId'],
      where: { stockCountId },
      _sum: { quantity: true },
      _count: { _all: true },
    });
    const warehouses = await this.prisma.warehouse.findMany({
      where: { id: { in: grouped.map((row) => row.warehouseId) } },
    });
    const byId = new Map(warehouses.map((warehouse) => [warehouse.id, warehouse]));
    return grouped
      .map((row) => {
        const warehouse = byId.get(row.warehouseId);
        return {
          warehouseId: row.warehouseId,
          warehouseCode: warehouse?.code ?? row.warehouseId,
          warehouseName: warehouse?.name ?? '',
          units: row._sum.quantity ?? 0,
          lines: row._count._all,
        };
      })
      .sort((a, b) => b.units - a.units);
  }
}
