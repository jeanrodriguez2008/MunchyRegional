import { Injectable } from '@nestjs/common';
import { ForbiddenException } from '@nestjs/common';
import {
  BusinessRuleError,
  ConflictError,
  NotFoundError,
} from '../../shared/domain/errors';
import type { User } from '../../users/domain/user';
import { resolveUnitFactor } from '../../shared/domain/units';
import type { Product } from '../../products/domain/product';
import { ProductRepository } from '../../products/application/ports/product.repository';
import {
  round2,
  type OcEstado,
  type SupplierLineRecord,
} from '../domain/billing.types';
import { buildSupplierInvoice, type CreateSupplierInvoiceData } from '../domain/supplier-invoice';
import {
  filterRows,
  reconcile,
  summarizeRows,
  type ReconciliationRowFilters,
} from '../domain/reconcile';
import { BillingRepository, type SupplierInvoiceFilters } from './ports/billing.repository';

export interface CreateSupplierInvoiceCommand {
  supplier?: string;
  number: string;
  date: Date;
  periodFrom?: Date | null;
  periodTo?: Date | null;
  status?: string;
  notes?: string | null;
  lines: {
    oc: string;
    productId: string;
    unit?: string;
    quantity: number; // cantidad en la unidad declarada
    amount: number;
  }[];
}

export interface ReconciliationQuery extends ReconciliationRowFilters {
  estado?: OcEstado;
}

@Injectable()
export class BillingService {
  constructor(
    private readonly billing: BillingRepository,
    private readonly products: ProductRepository,
  ) {}

  async listInvoices(filters: SupplierInvoiceFilters) {
    const result = await this.billing.findManyInvoices(filters);
    return {
      items: result.items.map((invoice) => invoice.toJSON()),
      total: result.total,
      page: filters.page,
      pageSize: filters.pageSize,
      totalPages: Math.max(1, Math.ceil(result.total / filters.pageSize)),
    };
  }

  async getInvoice(id: string) {
    const invoice = await this.billing.findInvoiceById(id);
    if (!invoice) throw new NotFoundError('La factura no existe.');
    return invoice.toJSON();
  }

  async createInvoice(command: CreateSupplierInvoiceCommand) {
    const number = command.number?.trim();
    if (!number) throw new BusinessRuleError('El número de factura es obligatorio.');
    if (!command.lines?.length) {
      throw new BusinessRuleError('La factura debe tener al menos una línea.');
    }

    const supplier = (command.supplier ?? 'MUNCHY').trim().toUpperCase() || 'MUNCHY';
    const activeInvoice = await this.billing.findActiveInvoiceByNumber(supplier, number);
    if (activeInvoice) {
      throw new ConflictError(
        `Ya existe una factura activa ${number} de ${supplier}. Anúlala antes de cargar una corrección.`,
      );
    }

    // Resuelve el producto y el factor de unidad de cada línea.
    const productIds = [...new Set(command.lines.map((line) => line.productId))];
    const found = await Promise.all(productIds.map((id) => this.products.findById(id)));
    const byId = new Map<string, Product>();
    productIds.forEach((id, index) => {
      const product = found[index];
      if (product) byId.set(id, product);
    });

    const lines: CreateSupplierInvoiceData['lines'] = [];
    for (const [index, line] of command.lines.entries()) {
      const product = byId.get(line.productId);
      if (!product) {
        throw new BusinessRuleError(`El producto de la línea ${index + 1} no existe.`);
      }
      if (!line.oc?.trim()) {
        throw new BusinessRuleError(`La línea ${index + 1} debe indicar la O/C.`);
      }
      if (!(line.quantity > 0)) {
        throw new BusinessRuleError(`La cantidad de la línea ${index + 1} debe ser mayor que cero.`);
      }
      if (!(line.amount > 0)) {
        throw new BusinessRuleError(`El monto de la línea ${index + 1} debe ser mayor que cero.`);
      }

      const { unit, factor } = resolveUnitFactor(line.unit, product);
      const quantity = Math.round(line.quantity * factor);
      if (quantity <= 0) {
        throw new BusinessRuleError(
          `Las unidades de la línea ${index + 1} deben ser mayor que cero.`,
        );
      }

      lines.push({
        oc: line.oc.trim(),
        productId: product.id,
        quantity,
        unit,
        rawQuantity: line.quantity,
        amount: Math.round(line.amount * 100) / 100,
      });
    }

    const data: CreateSupplierInvoiceData = {
      ...command,
      supplier,
      number,
      status: 'ACTIVA',
      lines,
    };

    // Valida la factura completa (periodo, líneas, montos) antes de guardar.
    buildSupplierInvoice(data);

    // Bloquea la carga si alguna línea factura más de lo vendido por O/C y
    // producto: esas unidades dejarían la O/C en estado Excedida.
    await this.assertInvoiceWithinAvailable(lines, byId);

    const invoice = await this.billing.createInvoice(data);
    return invoice.toJSON();
  }

  /**
   * Verifica que cada línea de la factura no supere el saldo vendido y aún no
   * facturado de su O/C y producto. Si se excede, se bloquea el guardado para
   * que la O/C no termine en estado Excedida por un error de captura.
   */
  private async assertInvoiceWithinAvailable(
    lines: CreateSupplierInvoiceData['lines'],
    productsById: Map<string, Product>,
  ) {
    const data = await this.billing.reconciliationData();
    const result = reconcile(data.receipts, data.sales, data.supplierLines, {
      entriesWithoutOcUnits: data.entriesWithoutOcUnits,
    });

    // Saldo disponible (vendido − facturado) por O/C y producto.
    const availableByKey = new Map<string, number>();
    for (const row of result.rows) {
      for (const product of row.products) {
        const key = availabilityKey(row.oc, product.productId);
        availableByKey.set(key, (availableByKey.get(key) ?? 0) + product.saldo);
      }
    }

    // Unidades solicitadas por O/C y producto, sumando líneas repetidas.
    const requestedByKey = new Map<
      string,
      { oc: string; productId: string; units: number }
    >();
    for (const line of lines) {
      const key = availabilityKey(line.oc, line.productId);
      const current = requestedByKey.get(key);
      if (current) {
        current.units += line.quantity;
      } else {
        requestedByKey.set(key, {
          oc: line.oc.trim(),
          productId: line.productId,
          units: line.quantity,
        });
      }
    }

    const exceeded: string[] = [];
    for (const [key, request] of requestedByKey) {
      const available = availableByKey.get(key) ?? 0;
      if (request.units <= available) continue;

      const product = productsById.get(request.productId);
      const label = product
        ? `${product.code} · ${product.description}`
        : request.productId;
      exceeded.push(
        `• O/C ${request.oc} · ${label}: disponible ${available} und, ` +
          `intentas facturar ${request.units} und (exceso ${request.units - available}).`,
      );
    }

    if (exceeded.length > 0) {
      throw new BusinessRuleError(
        `No se puede guardar la factura: ${
          exceeded.length === 1 ? 'una línea excede' : `${exceeded.length} líneas exceden`
        } las unidades vendidas por O/C y producto.\n${exceeded.join('\n')}`,
      );
    }
  }

  /**
   * Anula una factura sin eliminarla. El motivo es obligatorio y queda
   * registrado para que después se pueda cargar una factura corregida con
   * el mismo número.
   */
  async annulInvoice(id: string, reason: string, username: string) {
    const cleanReason = reason?.trim();
    if (!cleanReason || cleanReason.length < 5) {
      throw new BusinessRuleError(
        'Indica el motivo de la anulación (mínimo 5 caracteres).',
      );
    }
    if (cleanReason.length > 500) {
      throw new BusinessRuleError('El motivo no puede superar 500 caracteres.');
    }

    const invoice = await this.billing.findInvoiceById(id);
    if (!invoice) throw new NotFoundError('La factura no existe.');
    if ((invoice.status ?? '').trim().toUpperCase() === 'ANULADA') {
      throw new BusinessRuleError('La factura ya está anulada.');
    }

    const updated = await this.billing.annulInvoice(id, cleanReason, username);
    return updated.toJSON();
  }

  /**
   * Elimina por completo una factura (cabecera y líneas). Es una acción
   * exclusiva de la cuenta principal webmaster; el resto de roles solo puede
   * anular para conservar el historial.
   */
  async removeInvoice(id: string, actor: User) {
    if (!actor.isSuperAccount) {
      throw new ForbiddenException(
        'Solo la cuenta webmaster puede eliminar facturas. Usa Anular para conservar el historial.',
      );
    }

    const invoice = await this.billing.findInvoiceById(id);
    if (!invoice) throw new NotFoundError('La factura no existe.');

    await this.billing.removeInvoice(id);
    return { deleted: true };
  }

  /**
   * Concilia y aplica los filtros del corte una sola vez, para que la tabla,
   * los KPI y el detalle del saldo siempre coincidan.
   */
  private async reconciliationRows(query: ReconciliationQuery) {
    const [data, catalog] = await Promise.all([
      this.billing.reconciliationData(),
      this.products.findAll(),
    ]);

    const result = reconcile(data.receipts, data.sales, data.supplierLines, {
      entriesWithoutOcUnits: data.entriesWithoutOcUnits,
    });

    const rows = filterRows(result.rows, {
      oc: query.oc,
      estado: query.estado,
      from: query.from,
      to: query.to,
    });

    const products = new Map(catalog.map((product) => [product.id, product]));
    const ref = (productId: string) => {
      const product = products.get(productId);
      return {
        productCode: product?.code ?? '',
        productDescription: product?.description ?? '',
      };
    };

    return {
      result,
      rows,
      ref,
      unitPriceByProduct: latestUnitPrices(data.supplierLines),
    };
  }

  /**
   * Conciliación del corte: entradas (O/C) + ventas asignadas vs facturas de
   * Munchy, con totales recalculados sobre las filas filtradas.
   */
  async reconciliation(query: ReconciliationQuery) {
    const { result, rows, ref, unitPriceByProduct } = await this.reconciliationRows(query);
    let estimatedAmount = 0;
    let unpricedSaldoUnits = 0;
    const responseRows = rows.map((row) => {
      const products = row.products.map((product) => {
        const unitPrice = unitPriceByProduct.get(product.productId) ?? null;
        const productEstimatedAmount = estimateAmount(product.saldo, unitPrice);
        if (productEstimatedAmount !== null) estimatedAmount += productEstimatedAmount;
        else if (product.saldo > 0) unpricedSaldoUnits += product.saldo;
        return {
          ...product,
          ...ref(product.productId),
          unitPrice,
          estimatedAmount: productEstimatedAmount,
        };
      });
      return {
        ...row,
        estimatedAmount: round2(
          products.reduce((sum, product) => sum + (product.estimatedAmount ?? 0), 0),
        ),
        unpricedSaldoUnits: products.reduce(
          (sum, product) =>
            sum +
            (product.saldo > 0 && product.unitPrice === null ? product.saldo : 0),
          0,
        ),
        products,
        sales: row.sales.map((sale) => ({ ...sale, ...ref(sale.productId) })),
      };
    });

    return {
      rows: responseRows,
      totals: {
        ...summarizeRows(rows),
        estimatedAmount: round2(estimatedAmount),
        unpricedSaldoUnits,
      },
      unassignedSales: result.unassignedSales.map((sale) => ({
        ...sale,
        ...ref(sale.productId),
      })),
      entriesWithoutOcUnits: result.entriesWithoutOcUnits,
    };
  }

  /**
   * Desglose del «Saldo por facturar»: una línea por O/C y producto con
   * saldo pendiente (vendido − facturado > 0), con su total a facturar.
   */
  async pendingBilling(query: ReconciliationQuery) {
    const { rows, ref, unitPriceByProduct } = await this.reconciliationRows(query);

    const items = rows
      .flatMap((row) =>
        row.products
          .filter((product) => product.saldo > 0)
          .map((product) => {
            const unitPrice = unitPriceByProduct.get(product.productId) ?? null;
            return {
              oc: row.oc,
              date: row.date,
              productId: product.productId,
              ...ref(product.productId),
              vendido: product.vendido,
              facturado: product.facturado,
              saldo: product.saldo,
              unitPrice,
              estimatedAmount: estimateAmount(product.saldo, unitPrice),
            };
          }),
      )
      .sort((a, b) => {
        const dateA = a.date ? a.date.getTime() : Number.POSITIVE_INFINITY;
        const dateB = b.date ? b.date.getTime() : Number.POSITIVE_INFINITY;
        if (dateA !== dateB) return dateA - dateB;
        if (a.oc !== b.oc) return a.oc < b.oc ? -1 : 1;
        return a.productCode < b.productCode ? -1 : a.productCode > b.productCode ? 1 : 0;
      });

    const totals = items.reduce(
      (acc, item) => {
        acc.vendido += item.vendido;
        acc.facturado += item.facturado;
        acc.saldo += item.saldo;
        acc.estimatedAmount += item.estimatedAmount ?? 0;
        if (item.unitPrice === null) acc.unpricedSaldoUnits += item.saldo;
        acc.ocs.add(item.oc);
        acc.products.add(item.productId);
        return acc;
      },
      {
        vendido: 0,
        facturado: 0,
        saldo: 0,
        estimatedAmount: 0,
        unpricedSaldoUnits: 0,
        ocs: new Set<string>(),
        products: new Set<string>(),
      },
    );

    return {
      items,
      totals: {
        lines: items.length,
        ocs: totals.ocs.size,
        products: totals.products.size,
        vendido: totals.vendido,
        facturado: totals.facturado,
        saldo: totals.saldo,
        estimatedAmount: round2(totals.estimatedAmount),
        unpricedSaldoUnits: totals.unpricedSaldoUnits,
      },
      filters: {
        oc: query.oc ?? null,
        estado: query.estado ?? null,
        from: query.from ?? null,
        to: query.to ?? null,
      },
      generatedAt: new Date(),
    };
  }

  async ocOptions() {
    return this.billing.ocOptions();
  }
}

interface InvoiceProductPrice {
  invoiceId: string;
  productId: string;
  number: string;
  date: Date;
  createdAt: Date;
  units: number;
  amount: number;
}

function latestUnitPrices(lines: SupplierLineRecord[]): Map<string, number> {
  const invoiceProductPrices = new Map<string, InvoiceProductPrice>();
  for (const line of lines) {
    if (line.units <= 0 || line.amount <= 0) continue;
    const key = `${line.invoiceId}\u0000${line.productId}`;
    const current = invoiceProductPrices.get(key);
    if (current) {
      current.units += line.units;
      current.amount += line.amount;
    } else {
      invoiceProductPrices.set(key, {
        invoiceId: line.invoiceId,
        productId: line.productId,
        number: line.number,
        date: line.date,
        createdAt: line.createdAt ?? line.date,
        units: line.units,
        amount: line.amount,
      });
    }
  }

  const latestByProduct = new Map<string, InvoiceProductPrice>();
  for (const price of invoiceProductPrices.values()) {
    const current = latestByProduct.get(price.productId);
    const isLater =
      !current ||
      price.date.getTime() > current.date.getTime() ||
      (price.date.getTime() === current.date.getTime() &&
        (price.createdAt.getTime() > current.createdAt.getTime() ||
          (price.createdAt.getTime() === current.createdAt.getTime() &&
            (price.number > current.number ||
              (price.number === current.number && price.invoiceId > current.invoiceId)))));
    if (isLater) latestByProduct.set(price.productId, price);
  }

  return new Map(
    [...latestByProduct].map(([productId, price]) => [
      productId,
      price.amount / price.units,
    ]),
  );
}

function estimateAmount(saldo: number, unitPrice: number | null): number | null {
  return saldo > 0 && unitPrice !== null ? round2(saldo * unitPrice) : null;
}

/** Clave normalizada O/C + producto para comparar disponibilidad. */
function availabilityKey(oc: string, productId: string): string {
  return `${oc.trim().toUpperCase()}\u0000${productId}`;
}
