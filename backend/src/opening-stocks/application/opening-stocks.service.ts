import { Injectable } from '@nestjs/common';
import { BusinessRuleError, NotFoundError } from '../../shared/domain/errors';
import { resolveUnitFactor } from '../../shared/domain/units';
import { ProductRepository } from '../../products/application/ports/product.repository';
import { OpeningStockRepository } from './ports/opening-stock.repository';

export interface CreateOpeningStockCommand {
  date: Date;
  label: string;
  notes?: string | null;
  lines: {
    productId: string;
    quantity: number;
    unit?: string;
  }[];
}

@Injectable()
export class OpeningStocksService {
  constructor(
    private readonly stocks: OpeningStockRepository,
    private readonly products: ProductRepository,
  ) {}

  async list() {
    return (await this.stocks.list()).map((stock) => ({ ...stock }));
  }

  async get(id: string) {
    const stock = await this.stocks.findById(id);
    if (!stock) throw new NotFoundError('El inventario inicial no existe.');
    return stock;
  }

  async create(command: CreateOpeningStockCommand) {
    if (!command.lines?.length) {
      throw new BusinessRuleError('Agrega al menos una línea de inventario inicial.');
    }

    const combined = new Map<
      string,
      { productId: string; quantity: number; mangas: number; unit: string; rawQuantity: number }
    >();

    for (const line of command.lines) {
      if (!line.quantity || line.quantity <= 0) {
        throw new BusinessRuleError('Todas las cantidades deben ser mayores que cero.');
      }
      const product = await this.products.findById(line.productId);
      if (!product) throw new BusinessRuleError('Uno de los productos no existe.');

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

      const current = combined.get(line.productId);
      if (current) {
        current.quantity += quantity;
        current.mangas += mangas;
        current.rawQuantity += line.quantity;
      } else {
        combined.set(line.productId, {
          productId: line.productId,
          quantity,
          mangas,
          unit,
          rawQuantity: line.quantity,
        });
      }
    }

    const stock = await this.stocks.create({
      date: command.date,
      label: command.label.trim(),
      source: 'MANUAL',
      notes: command.notes ?? null,
      lines: [...combined.values()],
    });
    return { ...stock };
  }

  async remove(id: string) {
    try {
      await this.stocks.remove(id);
      return { deleted: true };
    } catch {
      throw new NotFoundError('El inventario inicial no existe o ya fue eliminado.');
    }
  }
}
