import { Injectable } from '@nestjs/common';
import { BusinessRuleError, NotFoundError } from '../../shared/domain/errors';
import { resolveUnitFactor } from '../../shared/domain/units';
import { ProductRepository } from '../../products/application/ports/product.repository';
import { WarehouseRepository } from '../../warehouses/application/ports/warehouse.repository';
import { StockCountRepository } from './ports/stock-count.repository';

export interface CreateStockCountCommand {
  date: Date;
  label: string;
  notes?: string | null;
  lines: {
    productId: string;
    warehouseId: string;
    quantity: number;
    unit?: string;
  }[];
}

@Injectable()
export class StockCountsService {
  constructor(
    private readonly counts: StockCountRepository,
    private readonly products: ProductRepository,
    private readonly warehouses: WarehouseRepository,
  ) {}

  async list() {
    return (await this.counts.list()).map((count) => ({ ...count }));
  }

  async get(id: string) {
    const count = await this.counts.findById(id);
    if (!count) throw new NotFoundError('La toma de inventario no existe.');
    return count;
  }

  async create(command: CreateStockCountCommand) {
    if (!command.lines?.length) {
      throw new BusinessRuleError('Agrega al menos una línea de inventario.');
    }

    const combined = new Map<
      string,
      {
        productId: string;
        warehouseId: string;
        quantity: number;
        mangas: number;
        unit: string;
        rawQuantity: number;
      }
    >();

    for (const line of command.lines) {
      if (!line.quantity || line.quantity <= 0) {
        throw new BusinessRuleError('Todas las cantidades deben ser mayores que cero.');
      }
      const product = await this.products.findById(line.productId);
      if (!product) throw new BusinessRuleError('Uno de los productos no existe.');
      const warehouse = await this.warehouses.findById(line.warehouseId);
      if (!warehouse) throw new BusinessRuleError('Uno de los almacenes no existe.');

      const { unit, factor } = resolveUnitFactor(line.unit ?? 'MANGA', product);
      const quantity = Math.round(line.quantity * factor);
      if (quantity <= 0) {
        throw new BusinessRuleError('La cantidad convertida a unidades debe ser mayor que cero.');
      }
      const mangas =
        unit.toUpperCase() === 'CJA'
          ? Math.round(line.quantity * product.mangasPerBox)
          : unit.toUpperCase() === 'UND'
            ? Math.round(quantity / Math.max(1, product.unitsPerManga))
            : Math.round(line.quantity);

      const key = `${line.productId}:${line.warehouseId}`;
      const current = combined.get(key);
      if (current) {
        current.quantity += quantity;
        current.mangas += mangas;
        current.rawQuantity += line.quantity;
      } else {
        combined.set(key, {
          productId: line.productId,
          warehouseId: line.warehouseId,
          quantity,
          mangas,
          unit,
          rawQuantity: line.quantity,
        });
      }
    }

    const count = await this.counts.create({
      date: command.date,
      label: command.label.trim(),
      source: 'MANUAL',
      notes: command.notes ?? null,
      lines: [...combined.values()],
    });
    return { ...count };
  }

  async remove(id: string) {
    try {
      await this.counts.remove(id);
      return { deleted: true };
    } catch {
      throw new NotFoundError('La toma de inventario no existe o ya fue eliminada.');
    }
  }
}
