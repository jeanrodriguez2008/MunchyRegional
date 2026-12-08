import { api, buildQuery } from '@/lib/api';
import type { Invoice, Paginated } from '@/lib/types';
import type { InvoiceFormValues } from '../_schemas/invoice';

export function listInvoices(query: {
  search?: string;
  productId?: string;
  from?: string;
  to?: string;
  page: number;
  pageSize: number;
}) {
  return api.get<Paginated<Invoice>>(`/invoices${buildQuery({ ...query })}`);
}

export function createInvoice(values: InvoiceFormValues) {
  return api.post<Invoice>('/invoices', values);
}

export function deleteInvoice(id: string) {
  return api.delete<{ deleted: boolean }>(`/invoices/${id}`);
}

export function deleteInvoices(ids: string[]) {
  return api.post<{ deleted: number }>('/invoices/bulk-delete', { ids });
}
