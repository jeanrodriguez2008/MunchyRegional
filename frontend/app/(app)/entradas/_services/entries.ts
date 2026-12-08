import { api, buildQuery } from '@/lib/api';
import type { Entry, Paginated } from '@/lib/types';
import type { EntryFormValues } from '../_schemas/entry';

export interface EntryQuery {
  search?: string;
  productId?: string;
  from?: string;
  to?: string;
  page: number;
  pageSize: number;
}

export function listEntries(query: EntryQuery) {
  return api.get<Paginated<Entry>>(`/entries${buildQuery({ ...query })}`);
}

export function createEntry(values: EntryFormValues) {
  return api.post<Entry>('/entries', values);
}

export function deleteEntry(id: string) {
  return api.delete<{ deleted: boolean }>(`/entries/${id}`);
}

export function deleteEntries(ids: string[]) {
  return api.post<{ deleted: number }>('/entries/bulk-delete', { ids });
}
