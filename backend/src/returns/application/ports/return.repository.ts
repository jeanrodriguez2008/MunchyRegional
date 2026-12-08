import type { Return } from '../../domain/return';

export interface ReturnFilters {
  search?: string;
  productId?: string;
  from?: Date;
  to?: Date;
  page: number;
  pageSize: number;
}

export abstract class ReturnRepository {
  abstract findMany(filters: ReturnFilters): Promise<{ items: Return[]; total: number }>;
  abstract create(data: {
    date: Date;
    productId: string;
    quantity: number;
    mangas: number;
    unit: string;
    rawQuantity: number;
    sourceWarehouseId: string | null;
    targetWarehouseId: string | null;
    route?: string | null;
    docNumber?: string | null;
    transferNumber: string | null;
    driver: string | null;
    reason: string | null;
    importBatchId?: string | null;
  }): Promise<Return>;
  abstract remove(id: string): Promise<void>;
  abstract removeMany(ids: string[]): Promise<number>;
  abstract totalsByProduct(from?: Date, to?: Date): Promise<Map<string, number>>;
}
