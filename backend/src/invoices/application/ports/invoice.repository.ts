import type { Invoice } from '../../domain/invoice';

export interface InvoiceFilters {
  search?: string;
  productId?: string;
  from?: Date;
  to?: Date;
  page: number;
  pageSize: number;
}

export abstract class InvoiceRepository {
  abstract findMany(filters: InvoiceFilters): Promise<{ items: Invoice[]; total: number }>;
  abstract create(data: {
    date: Date;
    productId: string;
    unit: string;
    quantity: number;
    totalUnits: number;
    client: string | null;
    docNumber: string | null;
    transferNumber?: string | null;
    route?: string | null;
    warehouseId: string | null;
    oc: string | null;
    status: string;
    reason: string | null;
    importBatchId?: string | null;
  }): Promise<Invoice>;
  abstract remove(id: string): Promise<void>;
  abstract removeMany(ids: string[]): Promise<number>;
  abstract totalsByProduct(from?: Date, to?: Date): Promise<Map<string, number>>;
}
