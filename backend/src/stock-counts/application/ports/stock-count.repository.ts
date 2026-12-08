import type { StockCountDetail, StockCountInputLine, StockCountSummary } from '../../domain/stock-count';

export interface WarehouseStock {
  warehouseId: string;
  warehouseCode: string;
  warehouseName: string;
  units: number;
  lines: number;
}

export abstract class StockCountRepository {
  abstract list(): Promise<StockCountSummary[]>;
  abstract findById(id: string): Promise<StockCountDetail | null>;
  abstract findLatest(): Promise<StockCountSummary | null>;
  abstract create(data: {
    date: Date;
    label: string;
    source: string;
    notes: string | null;
    lines: StockCountInputLine[];
    importBatchId?: string | null;
  }): Promise<StockCountSummary>;
  abstract remove(id: string): Promise<void>;
  abstract totalsByProduct(stockCountId: string): Promise<Map<string, number>>;
  abstract warehouseTotals(stockCountId: string): Promise<WarehouseStock[]>;
}
