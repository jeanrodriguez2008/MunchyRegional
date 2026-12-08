import type {
  OpeningStockDetail,
  OpeningStockInputLine,
  OpeningStockSummary,
} from '../../domain/opening-stock';

export abstract class OpeningStockRepository {
  abstract list(): Promise<OpeningStockSummary[]>;
  abstract findById(id: string): Promise<OpeningStockDetail | null>;
  abstract findLatest(): Promise<OpeningStockSummary | null>;
  abstract create(data: {
    date: Date;
    label: string;
    source: string;
    notes: string | null;
    lines: OpeningStockInputLine[];
    importBatchId?: string | null;
  }): Promise<OpeningStockSummary>;
  abstract remove(id: string): Promise<void>;
  abstract totalsByProduct(openingStockId: string): Promise<Map<string, number>>;
}
