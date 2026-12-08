import { describe, expect, it } from 'vitest';
import { splitImportRows } from './import-row-merge';

describe('splitImportRows', () => {
  it('updates matched lines, creates new lines and preserves unmatched existing lines', () => {
    const rows = [
      { document: 'FAC-1', product: 'p1', quantity: 12 },
      { document: 'FAC-1', product: 'p2', quantity: 4 },
    ];

    const result = splitImportRows(
      rows,
      [
        { id: 'existing-1', key: 'FAC-1:p1' },
        { id: 'existing-2', key: 'FAC-1:p3' },
      ],
      (row) => `${row.document}:${row.product}`,
    );

    expect(result).toEqual({
      updates: [{ id: 'existing-1', row: rows[0] }],
      creates: [rows[1]],
    });
  });

  it('treats rows without a document key as new and matches duplicate lines one-to-one', () => {
    const rows = [
      { document: null, product: 'p1' },
      { document: 'FAC-1', product: 'p1' },
      { document: 'FAC-1', product: 'p1' },
    ];

    const result = splitImportRows(
      rows,
      [
        { id: 'existing-1', key: 'FAC-1:p1' },
        { id: 'existing-2', key: 'FAC-1:p1' },
      ],
      (row) => (row.document ? `${row.document}:${row.product}` : null),
    );

    expect(result.updates.map(({ id }) => id)).toEqual(['existing-1', 'existing-2']);
    expect(result.creates).toEqual([rows[0]]);
  });
});
