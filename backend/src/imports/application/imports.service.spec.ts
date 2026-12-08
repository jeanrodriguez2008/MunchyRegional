import { ForbiddenException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { BusinessRuleError } from '../../shared/domain/errors';
import type { ProductRepository } from '../../products/application/ports/product.repository';
import type { WarehouseRepository } from '../../warehouses/application/ports/warehouse.repository';
import type { ImportType } from '../domain/import.types';
import { ExcelReader } from '../infrastructure/excel/excel.reader';
import type { ImportRepository } from './ports/import.repository';
import { ImportsService } from './imports.service';

function makeService(type = 'SUPPLIER_INVOICES') {
  const batch = {
    id: 'batch-1',
    type,
    fileName: 'cut.xlsx',
    status: 'VALIDATED',
    totalRows: 0,
    validRows: 0,
    errorRows: 0,
    rowsJson: '[]',
    errorsJson: '[]',
    previewJson: '{}',
    createdAt: new Date(),
    committedAt: null,
  };
  const imports = {
    findById: vi.fn(async () => batch),
    commit: vi.fn(async () => ({ created: 0, updated: 0 })),
    discard: vi.fn(async () => undefined),
  } as unknown as ImportRepository;
  const products = { findAll: vi.fn(async () => []) } as unknown as ProductRepository;
  const warehouses = { findAll: vi.fn(async () => []) } as unknown as WarehouseRepository;
  const reader = {} as ExcelReader;

  return { service: new ImportsService(imports, products, warehouses, reader), imports };
}

describe('ImportsService REGIONAL access', () => {
  it('allows REGIONAL to download and commit supplier invoice imports', async () => {
    const { service, imports } = makeService();

    const template = await service.template('SUPPLIER_INVOICES', 'REGIONAL');
    const result = await service.commit('batch-1', 'REGIONAL');

    expect(template.length).toBeGreaterThan(0);
    expect(result.status).toBe('COMMITTED');
    expect(imports.commit).toHaveBeenCalledWith(
      'batch-1',
      'SUPPLIER_INVOICES',
      [],
    );
  });

  it.each(['ENTRIES', 'INVOICES', 'RETURNS', 'STOCK_COUNTS'] satisfies ImportType[])(
    'blocks REGIONAL from the %s template and import',
    async (type) => {
      const { service } = makeService(type);

      await expect(service.template(type, 'REGIONAL')).rejects.toBeInstanceOf(
        ForbiddenException,
      );
      await expect(service.preview(type, undefined, 'REGIONAL')).rejects.toBeInstanceOf(
        ForbiddenException,
      );
      await expect(service.commit('batch-1', 'REGIONAL')).rejects.toBeInstanceOf(
        ForbiddenException,
      );
      await expect(service.discard('batch-1', 'REGIONAL')).rejects.toBeInstanceOf(
        ForbiddenException,
      );
    },
  );

  it('allows REGIONAL to preview supplier invoice files', async () => {
    const { service } = makeService();

    await expect(
      service.preview('SUPPLIER_INVOICES', undefined, 'REGIONAL'),
    ).rejects.toBeInstanceOf(BusinessRuleError);
  });
});
