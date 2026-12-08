import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../shared/infrastructure/prisma/prisma.service';
import { WarehouseRepository } from '../application/ports/warehouse.repository';
import { Warehouse } from '../domain/warehouse';
import { toDomainWarehouse, toWarehouseData } from './warehouse.mapper';

@Injectable()
export class PrismaWarehouseRepository implements WarehouseRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(search?: string): Promise<Warehouse[]> {
    const term = search?.trim();
    const records = await this.prisma.warehouse.findMany({
      where: term
        ? { OR: [{ code: { contains: term } }, { name: { contains: term } }] }
        : undefined,
      orderBy: [{ kind: 'asc' }, { code: 'asc' }],
    });
    return records.map(toDomainWarehouse);
  }

  async findById(id: string): Promise<Warehouse | null> {
    const record = await this.prisma.warehouse.findUnique({ where: { id } });
    return record ? toDomainWarehouse(record) : null;
  }

  async findByCode(code: string): Promise<Warehouse | null> {
    const record = await this.prisma.warehouse.findUnique({
      where: { code: code.trim().toUpperCase() },
    });
    return record ? toDomainWarehouse(record) : null;
  }

  async save(warehouse: Warehouse): Promise<Warehouse> {
    const record = await this.prisma.warehouse.create({ data: toWarehouseData(warehouse) });
    return toDomainWarehouse(record);
  }

  async update(warehouse: Warehouse): Promise<Warehouse> {
    const record = await this.prisma.warehouse.update({
      where: { id: warehouse.id },
      data: toWarehouseData(warehouse),
    });
    return toDomainWarehouse(record);
  }

  async remove(id: string): Promise<void> {
    await this.prisma.warehouse.delete({ where: { id } });
  }

  async countUsage(id: string): Promise<number> {
    const [invoices, sources, targets, stockLines] = await Promise.all([
      this.prisma.invoiceLine.count({ where: { warehouseId: id } }),
      this.prisma.returnLine.count({ where: { sourceWarehouseId: id } }),
      this.prisma.returnLine.count({ where: { targetWarehouseId: id } }),
      this.prisma.stockCountLine.count({ where: { warehouseId: id } }),
    ]);
    return invoices + sources + targets + stockLines;
  }
}
