import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../shared/infrastructure/prisma/prisma.service';
import { Product } from '../domain/product';
import { ProductRepository } from '../application/ports/product.repository';
import { toDomainProduct, toProductCreateData } from './product.mapper';

@Injectable()
export class PrismaProductRepository implements ProductRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(search?: string): Promise<Product[]> {
    const term = search?.trim();
    const records = await this.prisma.product.findMany({
      where: term
        ? {
            OR: [
              { code: { contains: term } },
              { description: { contains: term } },
            ],
          }
        : undefined,
      orderBy: { code: 'asc' },
    });
    return records.map(toDomainProduct);
  }

  async findById(id: string): Promise<Product | null> {
    const record = await this.prisma.product.findUnique({ where: { id } });
    return record ? toDomainProduct(record) : null;
  }

  async findByCode(code: string): Promise<Product | null> {
    const record = await this.prisma.product.findUnique({ where: { code } });
    return record ? toDomainProduct(record) : null;
  }

  async findByCodes(codes: string[]): Promise<Product[]> {
    if (codes.length === 0) return [];
    const records = await this.prisma.product.findMany({
      where: { code: { in: codes } },
    });
    return records.map(toDomainProduct);
  }

  async save(product: Product): Promise<Product> {
    const record = await this.prisma.product.create({
      data: toProductCreateData(product),
    });
    return toDomainProduct(record);
  }

  async update(product: Product): Promise<Product> {
    const record = await this.prisma.product.update({
      where: { id: product.id },
      data: {
        code: product.code,
        description: product.description,
        unitsPerBox: product.unitsPerBox,
        mangasPerBox: product.mangasPerBox,
        unitsPerManga: product.unitsPerManga,
        displayUnit: product.displayUnit,
        active: product.active,
      },
    });
    return toDomainProduct(record);
  }

  async remove(id: string): Promise<void> {
    await this.prisma.product.delete({ where: { id } });
  }

  async countUsage(id: string): Promise<number> {
    const [entries, invoices, returns, stockLines] = await Promise.all([
      this.prisma.entry.count({ where: { productId: id } }),
      this.prisma.invoiceLine.count({ where: { productId: id } }),
      this.prisma.returnLine.count({ where: { productId: id } }),
      this.prisma.stockCountLine.count({ where: { productId: id } }),
    ]);
    return entries + invoices + returns + stockLines;
  }
}
