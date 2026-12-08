import { BusinessRuleError } from '../../shared/domain/errors';

export interface StockCountSummary {
  id: string;
  date: Date;
  label: string;
  source: string;
  notes: string | null;
  createdAt: Date;
  importBatchId: string | null;
  totalUnits: number;
  totalLines: number;
  totalWarehouses: number;
}

export interface StockCountLineRecord {
  id: string;
  productId: string;
  productCode: string;
  productDescription: string;
  warehouseId: string;
  warehouseCode: string;
  warehouseName: string;
  quantity: number;
  mangas: number;
  unit: string;
  rawQuantity: number;
}

export interface StockCountDetail extends StockCountSummary {
  lines: StockCountLineRecord[];
}

export interface StockCountInputLine {
  productId: string;
  warehouseId: string;
  quantity: number;
  mangas: number;
  unit: string;
  rawQuantity: number;
}

export class StockCount {
  constructor(private readonly props: StockCountSummary) {
    if (!props.label?.trim()) {
      throw new BusinessRuleError('La toma de inventario necesita una etiqueta.');
    }
  }

  toJSON() {
    return { ...this.props };
  }
}
