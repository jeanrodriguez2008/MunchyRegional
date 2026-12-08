import { Injectable } from '@nestjs/common';
import { NotFoundError } from '../../shared/domain/errors';
import { ProductRepository } from '../../products/application/ports/product.repository';
import { EntryRepository } from '../../entries/application/ports/entry.repository';
import { InvoiceRepository } from '../../invoices/application/ports/invoice.repository';
import { ReturnRepository } from '../../returns/application/ports/return.repository';
import { StockCountRepository } from '../../stock-counts/application/ports/stock-count.repository';
import { OpeningStockRepository } from '../../opening-stocks/application/ports/opening-stock.repository';
import { aggregateTotals, buildConciliationRows } from '../domain/summary';

export interface SummaryFilters {
  openingStockId?: string;
  stockCountId?: string;
  from?: Date;
  to?: Date;
}

@Injectable()
export class SummaryService {
  constructor(
    private readonly products: ProductRepository,
    private readonly entries: EntryRepository,
    private readonly invoices: InvoiceRepository,
    private readonly returns: ReturnRepository,
    private readonly stockCounts: StockCountRepository,
    private readonly openingStocks: OpeningStockRepository,
  ) {}

  async get(filters: SummaryFilters) {
    const [products, entryTotals, invoiceTotals, returnTotals] = await Promise.all([
      this.products.findAll(),
      this.entries.totalsByProduct(filters.from, filters.to),
      this.invoices.totalsByProduct(filters.from, filters.to),
      this.returns.totalsByProduct(filters.from, filters.to),
    ]);

    const openingStock = filters.openingStockId
      ? await this.findOpeningStock(filters.openingStockId)
      : await this.openingStocks.findLatest();

    const stockCount = filters.stockCountId
      ? await this.findStockCount(filters.stockCountId)
      : await this.stockCounts.findLatest();

    const [openingTotals, inventoryTotals, warehouses] = await Promise.all([
      openingStock
        ? this.openingStocks.totalsByProduct(openingStock.id)
        : Promise.resolve(new Map<string, number>()),
      stockCount
        ? this.stockCounts.totalsByProduct(stockCount.id)
        : Promise.resolve(new Map<string, number>()),
      stockCount ? this.stockCounts.warehouseTotals(stockCount.id) : Promise.resolve([]),
    ]);

    const rows = buildConciliationRows(
      products.map((product) => ({
        id: product.id,
        code: product.code,
        description: product.description,
        unitsPerBox: product.unitsPerBox,
        mangasPerBox: product.mangasPerBox,
        unitsPerManga: product.unitsPerManga,
      })),
      {
        invInicial: openingTotals,
        despachado: entryTotals,
        devoluciones: returnTotals,
        facturacion: invoiceTotals,
        inventarioFisico: inventoryTotals,
      },
    );

    return {
      range: {
        from: filters.from ? filters.from.toISOString().slice(0, 10) : null,
        to: filters.to ? filters.to.toISOString().slice(0, 10) : null,
      },
      openingStock: openingStock
        ? {
            id: openingStock.id,
            date: openingStock.date,
            label: openingStock.label,
            totalUnits: openingStock.totalUnits,
            totalMangas: openingStock.totalMangas,
            totalLines: openingStock.totalLines,
          }
        : null,
      stockCount: stockCount
        ? {
            id: stockCount.id,
            date: stockCount.date,
            label: stockCount.label,
            totalUnits: stockCount.totalUnits,
            totalLines: stockCount.totalLines,
            totalWarehouses: stockCount.totalWarehouses,
          }
        : null,
      rows,
      totals: aggregateTotals(rows),
      warehouses,
      generatedAt: new Date(),
    };
  }

  private async findOpeningStock(id: string) {
    const stock = await this.openingStocks.findById(id);
    if (!stock) throw new NotFoundError('El inventario inicial seleccionado no existe.');
    return stock;
  }

  private async findStockCount(id: string) {
    const stockCount = await this.stockCounts.findById(id);
    if (!stockCount) throw new NotFoundError('La toma de inventario seleccionada no existe.');
    return stockCount;
  }
}
