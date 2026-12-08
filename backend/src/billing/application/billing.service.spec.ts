import ExcelJS from 'exceljs';
import { ForbiddenException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import type { Product } from '../../products/domain/product';
import type { ProductRepository } from '../../products/application/ports/product.repository';
import { BusinessRuleError, ConflictError } from '../../shared/domain/errors';
import type { User } from '../../users/domain/user';
import { buildPendingBillingWorkbook } from '../infrastructure/excel/pending-billing.exporter';
import type { ReconciliationData } from './ports/billing.repository';
import { BillingRepository } from './ports/billing.repository';
import { BillingService } from './billing.service';

const catalog = [
  { id: 'p1', code: 'MENTITAS', description: 'MENTITAS 14 UND' },
  { id: 'p2', code: 'CHOCOTAS', description: 'CHOCOTAS 10 UND' },
] as unknown as Product[];

const data: ReconciliationData = {
  receipts: [
    { oc: 'OC-1', date: new Date('2026-01-01'), productId: 'p1', units: 100 },
    { oc: 'OC-1', date: new Date('2026-01-01'), productId: 'p2', units: 10 },
    { oc: 'OC-2', date: new Date('2026-02-01'), productId: 'p1', units: 50 },
  ],
  sales: [
    { id: 's1', date: new Date('2026-01-10'), productId: 'p1', units: 30, manualOc: 'OC-1' },
    { id: 's2', date: new Date('2026-02-10'), productId: 'p1', units: 20, manualOc: 'OC-2' },
    { id: 's3', date: new Date('2026-01-11'), productId: 'p2', units: 5, manualOc: 'OC-1' },
  ],
  supplierLines: [
    {
      invoiceId: 'i1',
      number: 'F-1',
      date: new Date('2026-01-20'),
      oc: 'OC-1',
      productId: 'p1',
      units: 10,
      amount: 100,
    },
    {
      invoiceId: 'i2',
      number: 'F-2',
      date: new Date('2026-01-21'),
      oc: 'OC-1',
      productId: 'p2',
      units: 5,
      amount: 50,
    },
  ],
  entriesWithoutOcUnits: 0,
};

function buildService(source: ReconciliationData = data) {
  const billing = {
    reconciliationData: async () => source,
  } as unknown as BillingRepository;
  const products = {
    findAll: async () => catalog,
  } as unknown as ProductRepository;
  return new BillingService(billing, products);
}

function buildAnnulService(status = 'ACTIVA') {
  const invoice = {
    id: 'invoice-1',
    number: '27615',
    status,
  };
  const annulled = {
    toJSON: () => ({
      id: 'invoice-1',
      number: '27615',
      status: 'ANULADA',
      annulReason: 'monto incorrecto',
      annulledBy: 'admin',
    }),
  };
  const billing = {
    findInvoiceById: vi.fn(async () => invoice),
    annulInvoice: vi.fn(async () => annulled),
    findActiveInvoiceByNumber: vi.fn(async () => null),
    createInvoice: vi.fn(),
  } as unknown as BillingRepository;
  return {
    service: new BillingService(billing, {} as ProductRepository),
    billing,
  };
}

describe('BillingService.annulInvoice', () => {
  it('exige un motivo de anulación', async () => {
    const { service, billing } = buildAnnulService();

    await expect(service.annulInvoice('invoice-1', '   ', 'admin')).rejects.toBeInstanceOf(
      BusinessRuleError,
    );
    expect(billing.annulInvoice).not.toHaveBeenCalled();
  });

  it('anula la factura con el motivo y el usuario que la anula', async () => {
    const { service, billing } = buildAnnulService();

    const result = await service.annulInvoice(
      'invoice-1',
      '  monto incorrecto  ',
      'admin',
    );

    expect(billing.annulInvoice).toHaveBeenCalledWith(
      'invoice-1',
      'monto incorrecto',
      'admin',
    );
    expect(result).toMatchObject({ status: 'ANULADA' });
  });

  it('no permite anular una factura ya anulada', async () => {
    const { service } = buildAnnulService('ANULADA');

    await expect(
      service.annulInvoice('invoice-1', 'motivo válido', 'admin'),
    ).rejects.toBeInstanceOf(BusinessRuleError);
  });
});

describe('BillingService.removeInvoice', () => {
  const webmaster = { isSuperAccount: true } as User;
  const admin = { isSuperAccount: false } as User;

  function buildRemoveService() {
    const billing = {
      findInvoiceById: vi.fn(async () => ({ id: 'invoice-1', status: 'ACTIVA' })),
      removeInvoice: vi.fn(async () => undefined),
    } as unknown as BillingRepository;
    return {
      service: new BillingService(billing, {} as ProductRepository),
      billing,
    };
  }

  it('solo permite eliminar a la cuenta webmaster', async () => {
    const { service, billing } = buildRemoveService();

    await expect(service.removeInvoice('invoice-1', admin)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(billing.removeInvoice).not.toHaveBeenCalled();

    const result = await service.removeInvoice('invoice-1', webmaster);

    expect(result).toEqual({ deleted: true });
    expect(billing.removeInvoice).toHaveBeenCalledWith('invoice-1');
  });
});

describe('BillingService.createInvoice', () => {
  it('bloquea una segunda factura activa con el mismo número', async () => {
    const billing = {
      findActiveInvoiceByNumber: vi.fn(async () => ({ id: 'existing' })),
    } as unknown as BillingRepository;
    const service = new BillingService(billing, {} as ProductRepository);

    await expect(
      service.createInvoice({
        number: '27615',
        date: new Date('2026-11-24'),
        lines: [
          {
            oc: 'CV16 AL 20/11',
            productId: 'p1',
            quantity: 1,
            amount: 1,
          },
        ],
      }),
    ).rejects.toBeInstanceOf(ConflictError);
    expect(billing.findActiveInvoiceByNumber).toHaveBeenCalledWith(
      'MUNCHY',
      '27615',
    );
  });
});

describe('BillingService.createInvoice disponibilidad', () => {
  const base = { number: 'F-100', date: new Date('2026-03-01') };

  function buildInvoiceService(source: ReconciliationData = data) {
    const billing = {
      findActiveInvoiceByNumber: vi.fn(async () => null),
      reconciliationData: vi.fn(async () => source),
      createInvoice: vi.fn(async (payload: unknown) => ({
        toJSON: () => ({ id: 'new-invoice', ...(payload as object) }),
      })),
    } as unknown as BillingRepository;
    const products = {
      findById: vi.fn(
        async (id: string) => catalog.find((product) => product.id === id) ?? null,
      ),
    } as unknown as ProductRepository;
    return { service: new BillingService(billing, products), billing };
  }

  it('bloquea una línea que excede lo vendido por O/C y producto', async () => {
    const { service, billing } = buildInvoiceService();

    await expect(
      service.createInvoice({
        ...base,
        lines: [{ oc: 'OC-1', productId: 'p1', quantity: 21, amount: 10 }],
      }),
    ).rejects.toThrow(/disponible 20 und/);
    expect(billing.createInvoice).not.toHaveBeenCalled();
  });

  it('permite facturar exactamente el saldo disponible', async () => {
    const { service, billing } = buildInvoiceService();

    const result = await service.createInvoice({
      ...base,
      lines: [{ oc: 'OC-1', productId: 'p1', quantity: 20, amount: 10 }],
    });

    expect(result).toMatchObject({ id: 'new-invoice' });
    expect(billing.createInvoice).toHaveBeenCalledTimes(1);
  });

  it('suma las líneas repetidas de la misma O/C y producto antes de validar', async () => {
    const { service, billing } = buildInvoiceService();

    await expect(
      service.createInvoice({
        ...base,
        lines: [
          { oc: 'OC-1', productId: 'p1', quantity: 11, amount: 5 },
          { oc: 'OC-1', productId: 'p1', quantity: 10, amount: 5 },
        ],
      }),
    ).rejects.toThrow(/disponible 20 und/);
    expect(billing.createInvoice).not.toHaveBeenCalled();
  });

  it('bloquea un producto sin unidades vendidas en la O/C', async () => {
    const { service, billing } = buildInvoiceService();

    await expect(
      service.createInvoice({
        ...base,
        lines: [{ oc: 'OC-1', productId: 'p2', quantity: 1, amount: 5 }],
      }),
    ).rejects.toThrow(/disponible 0 und/);
    expect(billing.createInvoice).not.toHaveBeenCalled();
  });

  it('normaliza espacios y mayúsculas de la O/C al comparar', async () => {
    const { service } = buildInvoiceService();

    const result = await service.createInvoice({
      ...base,
      lines: [{ oc: '  oc-1  ', productId: 'p1', quantity: 20, amount: 10 }],
    });

    expect(result).toMatchObject({ id: 'new-invoice' });
  });
});

describe('BillingService.pendingBilling', () => {
  it('includes estimated amounts in reconciliation totals and product details', async () => {
    const result = await buildService().reconciliation({});

    expect(result.totals).toMatchObject({
      estimatedAmount: 400,
      unpricedSaldoUnits: 0,
    });
    expect(result.rows[0]).toMatchObject({
      estimatedAmount: 200,
      products: [
        { productId: 'p1', unitPrice: 10, estimatedAmount: 200 },
        { productId: 'p2', unitPrice: 10, estimatedAmount: null },
      ],
    });
  });

  it('desglosa solo los productos con saldo pendiente por O/C', async () => {
    const service = buildService();
    const result = await service.pendingBilling({});

    expect(result.items).toHaveLength(2);
    expect(result.items[0]).toMatchObject({
      oc: 'OC-1',
      productId: 'p1',
      productCode: 'MENTITAS',
      productDescription: 'MENTITAS 14 UND',
      vendido: 30,
      facturado: 10,
      saldo: 20,
      unitPrice: 10,
      estimatedAmount: 200,
    });
    expect(result.items[1]).toMatchObject({
      oc: 'OC-2',
      vendido: 20,
      facturado: 0,
      saldo: 20,
      unitPrice: 10,
      estimatedAmount: 200,
    });
  });

  it('calcula el total a facturar y excluye los productos ya facturados', async () => {
    const service = buildService();
    const result = await service.pendingBilling({});

    expect(result.totals).toEqual({
      lines: 2,
      ocs: 2,
      products: 1,
      vendido: 50,
      facturado: 10,
      saldo: 40,
      estimatedAmount: 400,
      unpricedSaldoUnits: 0,
    });
  });

  it('respeta los filtros del corte', async () => {
    const service = buildService();
    const result = await service.pendingBilling({ oc: 'OC-2' });

    expect(result.items).toHaveLength(1);
    expect(result.items[0].oc).toBe('OC-2');
    expect(result.totals.saldo).toBe(20);
  });

  it('uses the unit price from the latest invoice for each product', async () => {
    const source: ReconciliationData = {
      ...data,
      supplierLines: [
        ...data.supplierLines,
        {
          invoiceId: 'i3',
          number: 'F-3',
          date: new Date('2026-03-01'),
          oc: 'OC-1',
          productId: 'p1',
          units: 1,
          amount: 5,
        },
      ],
    };
    const result = await buildService(source).pendingBilling({});

    expect(result.items[0]).toMatchObject({
      oc: 'OC-1',
      saldo: 19,
      unitPrice: 5,
      estimatedAmount: 95,
    });
    expect(result.totals.estimatedAmount).toBe(195);
  });

  it('marks pending products without invoice history as unpriced', async () => {
    const source: ReconciliationData = {
      receipts: [
        { oc: 'OC-3', date: new Date('2026-03-01'), productId: 'p1', units: 5 },
      ],
      sales: [
        { id: 's4', date: new Date('2026-03-02'), productId: 'p1', units: 4, manualOc: 'OC-3' },
      ],
      supplierLines: [],
      entriesWithoutOcUnits: 0,
    };
    const result = await buildService(source).pendingBilling({});

    expect(result.items[0]).toMatchObject({
      saldo: 4,
      unitPrice: null,
      estimatedAmount: null,
    });
    expect(result.totals.estimatedAmount).toBe(0);
    expect(result.totals.unpricedSaldoUnits).toBe(4);
  });

  it('exports reference prices and estimated amounts to Excel', async () => {
    const pending = await buildService().pendingBilling({});
    const buffer = await buildPendingBillingWorkbook(pending);
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(buffer as unknown as ArrayBuffer);

    const sheet = workbook.getWorksheet('SALDO POR FACTURAR');
    expect(sheet?.getCell('H5').value).toBe('PRECIO UNITARIO REF. (USD/UND)');
    expect(sheet?.getCell('I5').value).toBe('MONTO ESTIMADO (USD)');
    expect(sheet?.getCell('H6').value).toBe(10);
    expect(sheet?.getCell('I6').value).toBe(200);
    expect(sheet?.getCell('I8').value).toBe(400);
  });
});
