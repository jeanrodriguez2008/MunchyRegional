import { BusinessRuleError } from '../../shared/domain/errors';

export interface OpeningStockSummary {
  id: string;
  date: Date;
  label: string;
  source: string;
  notes: string | null;
  createdAt: Date;
  importBatchId: string | null;
  totalUnits: number;
  totalMangas: number;
  totalLines: number;
}

export interface OpeningStockLineRecord {
  id: string;
  productId: string;
  productCode: string;
  productDescription: string;
  unitsPerManga: number;
  quantity: number;
  mangas: number;
  unit: string;
  rawQuantity: number;
}

export interface OpeningStockDetail extends OpeningStockSummary {
  lines: OpeningStockLineRecord[];
}

export interface OpeningStockInputLine {
  productId: string;
  quantity: number;
  mangas: number;
  unit: string;
  rawQuantity: number;
}

export class OpeningStock {
  constructor(private readonly props: OpeningStockSummary) {
    if (!props.label?.trim()) {
      throw new BusinessRuleError('El inventario inicial necesita una etiqueta.');
    }
  }

  toJSON() {
    return { ...this.props };
  }
}
