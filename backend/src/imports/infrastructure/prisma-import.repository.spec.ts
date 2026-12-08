import { describe, expect, it, vi } from 'vitest';
import { PrismaService } from '../../shared/infrastructure/prisma/prisma.service';
import type { ImportType, NormalizedRow } from '../domain/import.types';
import { PrismaImportRepository } from './prisma-import.repository';

function makeDelegate(existing: object[] = []) {
  return {
    findMany: vi.fn(async () => existing),
    update: vi.fn(async () => ({})),
    createMany: vi.fn(async ({ data }: { data: unknown[] }) => ({ count: data.length })),
  };
}

async function commit(
  type: ImportType,
  rows: NormalizedRow[],
  existing: object[],
  delegateName: 'entry' | 'invoiceLine' | 'returnLine',
) {
  const entry = makeDelegate(delegateName === 'entry' ? existing : []);
  const invoiceLine = makeDelegate(delegateName === 'invoiceLine' ? existing : []);
  const returnLine = makeDelegate(delegateName === 'returnLine' ? existing : []);
  const tx = {
    importBatch: {
      findUnique: vi.fn(async () => ({ id: 'batch-new', status: 'VALIDATED', errorRows: 0 })),
      update: vi.fn(async () => ({})),
    },
    entry,
    invoiceLine,
    returnLine,
    stockCount: { create: vi.fn(async () => ({})) },
  };
  const prisma = {
    $transaction: (callback: (client: typeof tx) => Promise<unknown>) => callback(tx),
  } as unknown as PrismaService;

  const result = await new PrismaImportRepository(prisma).commit('batch-new', type, rows);
  return { result, delegate: { entry, invoiceLine, returnLine }[delegateName] };
}

describe('PrismaImportRepository.commit', () => {
  it.each([
    {
      type: 'ENTRIES' as const,
      delegateName: 'entry' as const,
      existing: {
        id: 'old-line',
        docNumber: 'NE-1',
        transferNumber: 'TRF-1',
        productId: 'p1',
        sourceWarehouseId: 'w1',
        targetWarehouseId: 'w2',
        unit: 'CJA',
        createdAt: new Date('2026-11-01'),
      },
      row: {
        date: '2026-11-01',
        oc: null,
        productId: 'p1',
        quantity: 144,
        mangas: 12,
        unit: 'CJA',
        rawQuantity: 1,
        sourceWarehouseId: 'w1',
        targetWarehouseId: 'w2',
        route: 'C11',
        docNumber: 'NE-1',
        transferNumber: 'TRF-1',
        driver: null,
        notes: null,
      },
      quantity: 144,
    },
    {
      type: 'INVOICES' as const,
      delegateName: 'invoiceLine' as const,
      existing: {
        id: 'old-line',
        docNumber: 'FAC-1',
        transferNumber: 'TRF-1',
        productId: 'p1',
        warehouseId: 'w1',
        unit: 'MANGA',
        createdAt: new Date('2026-11-01'),
      },
      row: {
        date: '2026-11-01',
        docNumber: 'FAC-1',
        productId: 'p1',
        warehouseId: 'w1',
        quantity: 20,
        totalUnits: 240,
        unit: 'MANGA',
        client: 'Cliente',
        transferNumber: 'TRF-1',
        route: 'C11',
        status: 'Contabilizado',
        reason: null,
      },
      quantity: 20,
    },
    {
      type: 'RETURNS' as const,
      delegateName: 'returnLine' as const,
      existing: {
        id: 'old-line',
        transferNumber: 'TRF-1',
        productId: 'p1',
        sourceWarehouseId: 'w1',
        targetWarehouseId: 'w2',
        unit: 'CJA',
        createdAt: new Date('2026-11-01'),
      },
      row: {
        date: '2026-11-01',
        transferNumber: 'TRF-1',
        productId: 'p1',
        sourceWarehouseId: 'w1',
        targetWarehouseId: 'w2',
        quantity: 144,
        mangas: 12,
        rawQuantity: 1,
        unit: 'CJA',
        route: 'C11',
        docNumber: 'NE-1',
        driver: null,
        reason: null,
      },
      quantity: 144,
    },
  ])('updates a matching $type line instead of inserting a duplicate', async (scenario) => {
    const { result, delegate } = await commit(
      scenario.type,
      [scenario.row],
      [scenario.existing],
      scenario.delegateName,
    );

    expect(result).toEqual({ created: 0, updated: 1 });
    expect(delegate.update).toHaveBeenCalledWith({
      where: { id: 'old-line' },
      data: expect.objectContaining({
        importBatchId: 'batch-new',
        quantity: scenario.quantity,
      }),
    });
    expect(delegate.createMany).not.toHaveBeenCalled();
  });

  it('creates new invoice lines while updating a matching line; rows without a document stay new', async () => {
    const { result, delegate } = await commit(
      'INVOICES',
      [
        {
          date: '2026-11-01',
          docNumber: 'FAC-1',
          productId: 'p1',
          warehouseId: 'w1',
          quantity: 25,
          totalUnits: 300,
          unit: 'MANGA',
          client: 'Cliente',
          transferNumber: null,
          route: null,
          status: 'Contabilizado',
          reason: null,
        },
        {
          date: '2026-11-01',
          docNumber: 'FAC-1',
          productId: 'p2',
          warehouseId: 'w1',
          quantity: 5,
          totalUnits: 60,
          unit: 'MANGA',
          client: 'Cliente',
          transferNumber: null,
          route: null,
          status: 'Contabilizado',
          reason: null,
        },
        {
          date: '2026-11-01',
          docNumber: null,
          productId: 'p3',
          warehouseId: 'w1',
          quantity: 7,
          totalUnits: 84,
          unit: 'MANGA',
          client: 'Cliente',
          transferNumber: null,
          route: null,
          status: 'Contabilizado',
          reason: null,
        },
      ],
      [
        {
          id: 'old-line',
          docNumber: 'FAC-1',
          transferNumber: null,
          productId: 'p1',
          warehouseId: 'w1',
          unit: 'MANGA',
          createdAt: new Date('2026-11-01'),
        },
      ],
      'invoiceLine',
    );

    expect(result).toEqual({ created: 2, updated: 1 });
    expect(delegate.update).toHaveBeenCalledTimes(1);
    expect(delegate.createMany).toHaveBeenCalledWith({
      data: expect.arrayContaining([
        expect.objectContaining({ docNumber: 'FAC-1', productId: 'p2' }),
        expect.objectContaining({ docNumber: null, productId: 'p3' }),
      ]),
    });
  });
});
