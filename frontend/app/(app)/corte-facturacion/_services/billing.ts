import { api, apiUrl, buildQuery } from '@/lib/api';
import type {
  Paginated,
  PendingBillingResponse,
  ReconciliationResponse,
  SupplierInvoice,
} from '@/lib/types';
import type { SupplierInvoiceFormValues } from '../_schemas/supplier-invoice';

export function listSupplierInvoices(query: {
  search?: string;
  from?: string;
  to?: string;
  status?: string;
  page: number;
  pageSize: number;
}) {
  return api.get<Paginated<SupplierInvoice>>(
    `/billing/invoices${buildQuery({ ...query })}`,
  );
}

export function getSupplierInvoice(id: string) {
  return api.get<SupplierInvoice>(`/billing/invoices/${id}`);
}

export function createSupplierInvoice(values: SupplierInvoiceFormValues) {
  return api.post<SupplierInvoice>('/billing/invoices', {
    ...values,
    supplier: values.supplier?.trim() || undefined,
    notes: values.notes?.trim() || undefined,
    periodFrom: values.periodFrom || undefined,
    periodTo: values.periodTo || undefined,
  });
}

export function annulSupplierInvoice(id: string, reason: string) {
  return api.post<SupplierInvoice>(`/billing/invoices/${id}/annul`, {
    reason: reason.trim(),
  });
}

/** Elimina la factura completa. Solo la cuenta webmaster puede usar esta acción. */
export function deleteSupplierInvoice(id: string) {
  return api.delete<{ deleted: boolean }>(`/billing/invoices/${id}`);
}

export function getReconciliation(query: {
  oc?: string;
  estado?: string;
  from?: string;
  to?: string;
}) {
  return api.get<ReconciliationResponse>(
    `/billing/reconciliation${buildQuery({ ...query })}`,
  );
}

export interface PendingBillingQuery {
  oc?: string;
  estado?: string;
  from?: string;
  to?: string;
}

/** Desglose por O/C y producto de las unidades pendientes de facturar. */
export function getPendingBilling(query: PendingBillingQuery) {
  return api.get<PendingBillingResponse>(
    `/billing/reconciliation/pending${buildQuery({ ...query })}`,
  );
}

/** URL del Excel con el detalle y el total a facturar. */
export function pendingBillingExportUrl(query: PendingBillingQuery) {
  return apiUrl(`/billing/reconciliation/pending/export${buildQuery({ ...query })}`);
}

/** O/C conocidas (entradas y facturas) para los selectores. */
export function listOcOptions() {
  return api.get<string[]>('/billing/oc-options');
}
