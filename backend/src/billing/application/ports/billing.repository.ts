import type { OcReceipt, SaleRecord, SupplierLineRecord } from '../../domain/billing.types';
import type { CreateSupplierInvoiceData, SupplierInvoice } from '../../domain/supplier-invoice';

export interface SupplierInvoiceFilters {
  search?: string;
  from?: Date;
  to?: Date;
  status?: string;
  page: number;
  pageSize: number;
}

/** Datos crudos que alimentan la conciliación del corte. */
export interface ReconciliationData {
  receipts: OcReceipt[];
  sales: SaleRecord[];
  supplierLines: SupplierLineRecord[];
  entriesWithoutOcUnits: number;
}

export abstract class BillingRepository {
  abstract findManyInvoices(filters: SupplierInvoiceFilters): Promise<{
    items: SupplierInvoice[];
    total: number;
  }>;
  abstract findInvoiceById(id: string): Promise<SupplierInvoice | null>;
  abstract findActiveInvoiceByNumber(
    supplier: string,
    number: string,
  ): Promise<SupplierInvoice | null>;
  abstract createInvoice(data: CreateSupplierInvoiceData): Promise<SupplierInvoice>;
  abstract annulInvoice(
    id: string,
    reason: string,
    username: string,
  ): Promise<SupplierInvoice>;
  abstract removeInvoice(id: string): Promise<void>;
  abstract reconciliationData(): Promise<ReconciliationData>;
  /** O/C conocidas (entradas y facturas) para los selectores del sistema. */
  abstract ocOptions(): Promise<string[]>;
}
