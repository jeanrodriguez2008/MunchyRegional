import { Injectable } from '@nestjs/common';
import { BusinessRuleError, NotFoundError } from '../../shared/domain/errors';
import { resolveUnitFactor } from '../../shared/domain/units';
import { ProductRepository } from '../../products/application/ports/product.repository';
import { EntryRepository } from './ports/entry.repository';

export interface CreateEntryCommand {
  date: Date;
  oc?: string | null;
  productId: string;
  quantity: number;
  unit?: string;
  sourceWarehouseId?: string | null;
  targetWarehouseId?: string | null;
  route?: string | null;
  docNumber?: string | null;
  transferNumber?: string | null;
  driver?: string | null;
  notes?: string | null;
}

@Injectable()
export class EntriesService {
  constructor(
    private readonly entries: EntryRepository,
    private readonly products: ProductRepository,
  ) {}

  async list(filters: {
    search?: string;
    productId?: string;
    from?: Date;
    to?: Date;
    page: number;
    pageSize: number;
  }) {
    const result = await this.entries.findMany(filters);
    return {
      items: result.items.map((entry) => entry.toJSON()),
      total: result.total,
      page: filters.page,
      pageSize: filters.pageSize,
      totalPages: Math.max(1, Math.ceil(result.total / filters.pageSize)),
    };
  }

  async create(command: CreateEntryCommand) {
    if (!command.quantity || command.quantity <= 0) {
      throw new BusinessRuleError('La cantidad del despacho debe ser mayor que cero.');
    }

    const product = await this.products.findById(command.productId);
    if (!product) throw new BusinessRuleError('El producto seleccionado no existe.');

    const { unit, factor } = resolveUnitFactor(command.unit ?? 'CJA', product);
    const quantity = Math.round(command.quantity * factor);
    if (quantity <= 0) {
      throw new BusinessRuleError('La cantidad convertida a unidades debe ser mayor que cero.');
    }
    const mangas =
      unit.toUpperCase() === 'CJA'
        ? Math.round(command.quantity * product.mangasPerBox)
        : unit.toUpperCase() === 'UND'
          ? Math.round(quantity / Math.max(1, product.unitsPerManga))
          : Math.round(command.quantity);

    const entry = await this.entries.create({
      date: command.date,
      oc: command.oc ?? null,
      productId: product.id,
      quantity,
      mangas,
      unit,
      rawQuantity: command.quantity,
      sourceWarehouseId: command.sourceWarehouseId ?? null,
      targetWarehouseId: command.targetWarehouseId ?? null,
      route: command.route ?? null,
      docNumber: command.docNumber ?? null,
      transferNumber: command.transferNumber ?? null,
      driver: command.driver ?? null,
      notes: command.notes ?? null,
    });
    return entry.toJSON();
  }

  async remove(id: string) {
    try {
      await this.entries.remove(id);
      return { deleted: true };
    } catch {
      throw new NotFoundError('El despacho no existe o ya fue eliminado.');
    }
  }

  async removeMany(ids: string[]) {
    const uniqueIds = [...new Set(ids)];
    if (uniqueIds.length === 0) {
      throw new BusinessRuleError('Selecciona al menos un registro para eliminar.');
    }
    return { deleted: await this.entries.removeMany(uniqueIds) };
  }
}
