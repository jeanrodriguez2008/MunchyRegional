import type { Entry } from '../../domain/entry';

export interface EntryFilters {
  search?: string;
  productId?: string;
  from?: Date;
  to?: Date;
  page: number;
  pageSize: number;
}

export abstract class EntryRepository {
  abstract findMany(filters: EntryFilters): Promise<{ items: Entry[]; total: number }>;
  abstract create(data: {
    date: Date;
    oc: string | null;
    productId: string;
    quantity: number;
    mangas: number;
    unit: string;
    rawQuantity: number;
    sourceWarehouseId?: string | null;
    targetWarehouseId?: string | null;
    route?: string | null;
    docNumber?: string | null;
    transferNumber?: string | null;
    driver?: string | null;
    notes: string | null;
    importBatchId?: string | null;
  }): Promise<Entry>;
  abstract remove(id: string): Promise<void>;
  abstract removeMany(ids: string[]): Promise<number>;
  abstract totalsByProduct(from?: Date, to?: Date): Promise<Map<string, number>>;
}
