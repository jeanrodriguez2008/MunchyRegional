import { Injectable } from '@nestjs/common';
import { BusinessRuleError, NotFoundError } from '../../shared/domain/errors';
import { resolveUnitFactor } from '../../shared/domain/units';
import { ProductRepository } from '../../products/application/ports/product.repository';
import { WarehouseRepository } from '../../warehouses/application/ports/warehouse.repository';
import { InvoiceRepository } from './ports/invoice.repository';

export interface CreateInvoiceCommand {
  date: Date;
  productId: string;
  unit?: string;
  quantity: number;
  client?: string | null;
  docNumber?: string | null;
  transferNumber?: string | null;
  route?: string | null;
  warehouseId?: string | null;
  oc?: string | null;
  status?: string;
  reason?: string | null;
}

@Injectable()
export class InvoicesService {
  constructor(
    private readonly invoices: InvoiceRepository,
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
    const result = await this.invoices.findMany(filters);
    return {
      items: result.items.map((invoice) => invoice.toJSON()),
      total: result.total,
      page: filters.page,
      pageSize: filters.pageSize,
      totalPages: Math.max(1, Math.ceil(result.total / filters.pageSize)),
    };
  }

  async create(command: CreateInvoiceCommand) {
    if (!command.quantity || command.quantity <= 0) {
      throw new BusinessRuleError('La cantidad facturada debe ser mayor que cero.');
    }

    const product = await this.products.findById(command.productId);
    if (!product) throw new BusinessRuleError('El producto seleccionado no existe.');

    if (command.warehouseId) {
      const warehouse = await this.warehouses.findById(command.warehouseId);
      if (!warehouse) throw new BusinessRuleError('El almacén seleccionado no existe.');
    }

    const { unit, factor } = resolveUnitFactor(command.unit ?? 'MANGA', product);
    const totalUnits = Math.round(command.quantity * factor);
    if (totalUnits <= 0) {
      throw new BusinessRuleError('El total en unidades debe ser mayor que cero.');
    }

    const invoice = await this.invoices.create({
      date: command.date,
      productId: product.id,
      unit,
      quantity: command.quantity,
      totalUnits,
      client: command.client ?? null,
      docNumber: command.docNumber ?? null,
      transferNumber: command.transferNumber ?? null,
      route: command.route ?? null,
      warehouseId: command.warehouseId || null,
      oc: command.oc?.trim() || null,
      status: command.status?.trim() || 'Contabilizado',
      reason: command.reason ?? null,
    });
    return invoice.toJSON();
  }

  async remove(id: string) {
    try {
      await this.invoices.remove(id);
      return { deleted: true };
    } catch {
      throw new NotFoundError('La salida no existe o ya fue eliminada.');
    }
  }

  async removeMany(ids: string[]) {
    const uniqueIds = [...new Set(ids)];
    if (uniqueIds.length === 0) {
      throw new BusinessRuleError('Selecciona al menos un registro para eliminar.');
    }
    return { deleted: await this.invoices.removeMany(uniqueIds) };
  }
}
