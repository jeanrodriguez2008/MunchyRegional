import type { ImportType, NormalizedRow } from '../../domain/import.types';

export interface ImportBatchRecord {
  id: string;
  type: string;
  fileName: string;
  status: string;
  totalRows: number;
  validRows: number;
  errorRows: number;
  rowsJson: string;
  errorsJson: string;
  previewJson: string;
  createdAt: Date;
  committedAt: Date | null;
}

export interface CreateImportBatchData {
  type: ImportType;
  fileName: string;
  totalRows: number;
  validRows: number;
  errorRows: number;
  rowsJson: string;
  errorsJson: string;
  previewJson: string;
}

export abstract class ImportRepository {
  abstract create(data: CreateImportBatchData): Promise<ImportBatchRecord>;
  abstract findById(id: string): Promise<ImportBatchRecord | null>;
  abstract list(limit: number): Promise<ImportBatchRecord[]>;
  abstract discard(id: string): Promise<void>;
  abstract commit(
    batchId: string,
    type: ImportType,
    rows: NormalizedRow[],
  ): Promise<{ created: number; updated: number }>;
}
