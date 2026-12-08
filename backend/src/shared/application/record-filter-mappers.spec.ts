import { describe, expect, it } from 'vitest';
import { toEntryWhere } from '../../entries/infrastructure/entry.mapper';
import { toInvoiceWhere } from '../../invoices/infrastructure/invoice.mapper';
import { toReturnWhere } from '../../returns/infrastructure/return.mapper';
import { toUtcDate } from './date';

const filters = {
  productId: 'product-1',
  from: toUtcDate('2026-11-10'),
  to: toUtcDate('2026-11-19'),
  page: 1,
  pageSize: 15,
};

const expectedWhere = {
  productId: 'product-1',
  date: {
    gte: new Date('2026-11-10T00:00:00.000Z'),
    lt: new Date('2026-11-20T00:00:00.000Z'),
  },
};

describe('record list filters', () => {
  it('filters entries by product and includes the full end date', () => {
    expect(toEntryWhere(filters)).toEqual(expectedWhere);
  });

  it('filters invoices by product and includes the full end date', () => {
    expect(toInvoiceWhere(filters)).toEqual(expectedWhere);
  });

  it('filters returns by product and includes the full end date', () => {
    expect(toReturnWhere(filters)).toEqual(expectedWhere);
  });
});
