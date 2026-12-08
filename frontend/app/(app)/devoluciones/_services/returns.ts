import { api, buildQuery } from '@/lib/api';
import type { Paginated, ReturnLine } from '@/lib/types';
import type { ReturnFormValues } from '../_schemas/return';

export function listReturns(query: {
  search?: string;
  productId?: string;
  from?: string;
  to?: string;
  page: number;
  pageSize: number;
}) {
  return api.get<Paginated<ReturnLine>>(`/returns${buildQuery({ ...query })}`);
}

export function createReturn(values: ReturnFormValues) {
  return api.post<ReturnLine>('/returns', values);
}

export function deleteReturn(id: string) {
  return api.delete<{ deleted: boolean }>(`/returns/${id}`);
}

export function deleteReturns(ids: string[]) {
  return api.post<{ deleted: number }>('/returns/bulk-delete', { ids });
}
