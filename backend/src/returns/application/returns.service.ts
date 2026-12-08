import { Injectable } from '@nestjs/common';
import { BusinessRuleError, NotFoundError } from '../../shared/domain/errors';
import { resolveUnitFactor } from '../../shared/domain/units';
import { ProductRepository } from '../../products/application/ports/product.repository';
import { WarehouseRepository } from '../../warehouses/application/ports/warehouse.repository';
import { ReturnRepository } from './ports/return.repository';

export interface CreateReturnCommand {
  date: Date;
  productId: string;
  quantity: number;
  unit?: string;
  sourceWarehouseId?: string | null;
  targetWarehouseId?: string | null;
  route?: string | null;
  docNumber?: string | null;
  transferNumber?: string | null;
  driver?: string | null;
  reason?: string | null;
}

@Injectable()
export class ReturnsService {
  constructor(
    private readonly returns: ReturnRepository,
    private readonly products: ProductRepository,
    private readonly warehouses: WarehouseRepository,
  ) {}

  async list(filters: {
    search?: string;
    productId?: string;
    from?: Date;
    to?: Date;
    page: number;
    pageSize: number;
  }) {
    const result = await this.returns.findMany(filters);
    return {
      items: result.items.map((item) => item.toJSON()),
      total: result.total,
      page: filters.page,
      pageSize: filters.pageSize,
      totalPages: Math.max(1, Math.ceil(result.total / filters.pageSize)),
    };
  }

  async create(command: CreateReturnCommand) {
    if (!command.quantity || command.quantity <= 0) {
      throw new BusinessRuleError('La cantidad de la devolución debe ser mayor que cero.');
    }

    const product = await this.products.findById(command.productId);
    if (!product) throw new BusinessRuleError('El producto seleccionado no existe.');

    if (command.sourceWarehouseId) {
      const source = await this.warehouses.findById(command.sourceWarehouseId);
      if (!source) throw new BusinessRuleError('El almacén de salida no existe.');
    }
    if (command.targetWarehouseId) {
      const target = await this.warehouses.findById(command.targetWarehouseId);
      if (!target) throw new BusinessRuleError('El almacén destino no existe.');
    }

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

    const item = await this.returns.create({
      date: command.date,
      productId: product.id,
      quantity,
      mangas,
      unit,
      rawQuantity: command.quantity,
      sourceWarehouseId: command.sourceWarehouseId || null,
      targetWarehouseId: command.targetWarehouseId || null,
      route: command.route ?? null,
      docNumber: command.docNumber ?? null,
      transferNumber: command.transferNumber ?? null,
      driver: command.driver ?? null,
      reason: command.reason ?? null,
    });
    return item.toJSON();
  }

  async remove(id: string) {
    try {
      await this.returns.remove(id);
      return { deleted: true };
    } catch {
      throw new NotFoundError('La devolución no existe o ya fue eliminada.');
    }
  }

  async removeMany(ids: string[]) {
    const uniqueIds = [...new Set(ids)];
    if (uniqueIds.length === 0) {
      throw new BusinessRuleError('Selecciona al menos un registro para eliminar.');
    }
    return { deleted: await this.returns.removeMany(uniqueIds) };
  }
}
