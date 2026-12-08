import { describe, expect, it } from 'vitest';
import type { OcReceipt, SaleRecord, SupplierLineRecord } from './billing.types';
import {
  allocateSalesFifo,
  estadoDe,
  filterRows,
  reconcile,
  summarizeRows,
} from './reconcile';

const day = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

function receipt(oc: string, productId: string, units: number, date: string): OcReceipt {
  return { oc, productId, units, date: day(date) };
}

function sale(
  id: string,
  productId: string,
  units: number,
  date: string,
  manualOc: string | null = null,
): SaleRecord {
  return { id, productId, units, date: day(date), manualOc };
}

function line(
  invoiceId: string,
  number: string,
  oc: string,
  productId: string,
  units: number,
  amount: number,
  date = '2026-03-01',
): SupplierLineRecord {
  return { invoiceId, number, date: day(date), oc, productId, units, amount };
}

describe('allocateSalesFifo', () => {
  it('asigna a la O/C más antigua primero y reparte entre varias', () => {
    const receipts = [
      receipt('OC-1', 'p1', 100, '2026-01-01'),
      receipt('OC-2', 'p1', 50, '2026-02-01'),
    ];
    const allocations = allocateSalesFifo(receipts, [sale('s1', 'p1', 120, '2026-03-05')]);

    expect(allocations).toEqual([
      { saleId: 's1', oc: 'OC-1', units: 100, source: 'FIFO' },
      { saleId: 's1', oc: 'OC-2', units: 20, source: 'FIFO' },
    ]);
  });

  it('respeta la asignación manual y le resta capacidad al FIFO', () => {
    const receipts = [
      receipt('OC-ANTIGUA', 'p1', 100, '2026-01-01'),
      receipt('OC-NUEVA', 'p1', 100, '2026-02-01'),
    ];
    const allocations = allocateSalesFifo(receipts, [
      sale('manual', 'p1', 50, '2026-03-10', 'OC-NUEVA'),
      sale('fifo', 'p1', 120, '2026-03-11'),
    ]);

    expect(allocations).toContainEqual({
      saleId: 'manual',
      oc: 'OC-NUEVA',
      units: 50,
      source: 'MANUAL',
    });
    // La OC-NUEVA quedó con 50 disponibles: el FIFO toma la antigua primero.
    expect(allocations).toContainEqual({ saleId: 'fifo', oc: 'OC-ANTIGUA', units: 100, source: 'FIFO' });
    expect(allocations).toContainEqual({ saleId: 'fifo', oc: 'OC-NUEVA', units: 20, source: 'FIFO' });
    expect(allocations.filter((a) => a.saleId === 'fifo').reduce((n, a) => n + a.units, 0)).toBe(120);
  });

  it('deja en null las unidades que no alcanzan para ninguna O/C', () => {
    const allocations = allocateSalesFifo(
      [receipt('OC-1', 'p1', 100, '2026-01-01')],
      [sale('s1', 'p1', 150, '2026-03-01')],
    );

    expect(allocations).toEqual([
      { saleId: 's1', oc: 'OC-1', units: 100, source: 'FIFO' },
      { saleId: 's1', oc: null, units: 50, source: 'FIFO' },
    ]);
  });

  it('asigna en null cuando el producto no tiene entradas con O/C', () => {
    const allocations = allocateSalesFifo([], [sale('s1', 'p9', 30, '2026-03-01')]);
    expect(allocations).toEqual([{ saleId: 's1', oc: null, units: 30, source: 'FIFO' }]);
  });

  it('procesa las ventas más antiguas primero en el FIFO', () => {
    const receipts = [receipt('OC-1', 'p1', 100, '2026-01-01')];
    const allocations = allocateSalesFifo(receipts, [
      sale('nueva', 'p1', 60, '2026-03-20'),
      sale('vieja', 'p1', 60, '2026-03-01'),
    ]);

    // La venta vieja consume 60 de los 100; la nueva toma el resto (40) y
    // le quedan 20 unidades sin O/C.
    expect(allocations).toEqual([
      { saleId: 'vieja', oc: 'OC-1', units: 60, source: 'FIFO' },
      { saleId: 'nueva', oc: 'OC-1', units: 40, source: 'FIFO' },
      { saleId: 'nueva', oc: null, units: 20, source: 'FIFO' },
    ]);
  });
});

describe('estadoDe', () => {
  it('etiqueta los cuatro estados del corte', () => {
    expect(estadoDe(0, 0)).toBe('SIN_VENTA');
    expect(estadoDe(100, 100)).toBe('CUADRADA');
    expect(estadoDe(100, 60)).toBe('PENDIENTE');
    expect(estadoDe(60, 100)).toBe('EXCEDIDA');
  });
});

describe('reconcile', () => {
  it('cruza entradas, ventas y facturas por O/C con sus totales', () => {
    const receipts = [
      receipt('OC-1', 'p1', 100, '2026-01-01'),
      receipt('OC-2', 'p1', 50, '2026-02-01'),
    ];
    const sales = [sale('s1', 'p1', 120, '2026-03-05')];
    const lines = [line('f1', 'F-001', 'OC-1', 'p1', 60, 600)];

    const result = reconcile(receipts, sales, lines, { entriesWithoutOcUnits: 12 });

    expect(result.rows).toHaveLength(2);
    const [oc1, oc2] = result.rows;
    expect(oc1.oc).toBe('OC-1');
    expect(oc1.entradas).toBe(100);
    expect(oc1.vendido).toBe(100);
    expect(oc1.facturado).toBe(60);
    expect(oc1.facturadoMonto).toBe(600);
    expect(oc1.saldo).toBe(40); // vendido − facturado
    expect(oc1.porVender).toBe(0); // entradas − vendido
    expect(oc1.estado).toBe('PENDIENTE');
    expect(oc1.invoices.map((i) => i.number)).toEqual(['F-001']);
    expect(oc1.products).toEqual([
      { productId: 'p1', entradas: 100, vendido: 100, facturado: 60, saldo: 40 },
    ]);

    expect(oc2.vendido).toBe(20);
    expect(oc2.estado).toBe('PENDIENTE');
    expect(oc2.invoices).toHaveLength(0);

    expect(result.totals).toMatchObject({
      ocs: 2,
      entradas: 150,
      vendido: 120,
      facturado: 60,
      facturadoMonto: 600,
      saldo: 60,
      porVender: 30,
      pendientes: 2,
    });
    expect(result.entriesWithoutOcUnits).toBe(12);
    expect(result.unassignedSales).toHaveLength(0);
  });

  it('marca CUADRADA cuando facturado iguala vendido y EXCEDIDA si lo pasa', () => {
    const receipts = [receipt('OC-C', 'p1', 100, '2026-01-01')];
    const sales = [sale('s1', 'p1', 80, '2026-03-01')];
    const lines = [line('f1', 'F-1', 'OC-C', 'p1', 80, 800)];

    const cuadrada = reconcile(receipts, sales, lines).rows[0];
    expect(cuadrada.estado).toBe('CUADRADA');
    expect(cuadrada.saldo).toBe(0);

    const excedida = reconcile(receipts, sales, [
      line('f1', 'F-1', 'OC-C', 'p1', 95, 950),
    ]).rows[0];
    expect(excedida.estado).toBe('EXCEDIDA');
    expect(excedida.saldo).toBe(-15);
  });

  it('marca SIN_VENTA cuando nadie ha vendido ni facturado', () => {
    const result = reconcile([receipt('OC-X', 'p1', 40, '2026-01-01')], [], []);
    expect(result.rows[0].estado).toBe('SIN_VENTA');
    expect(result.rows[0].porVender).toBe(40);
    expect(result.totals.sinVenta).toBe(1);
  });

  it('una factura puede cubrir varias O/C y aparece en ambas', () => {
    const receipts = [
      receipt('OC-1', 'p1', 100, '2026-01-01'),
      receipt('OC-2', 'p2', 60, '2026-01-15'),
    ];
    const sales = [
      sale('s1', 'p1', 100, '2026-03-01'),
      sale('s2', 'p2', 60, '2026-03-02'),
    ];
    const lines = [
      line('f1', 'F-100', 'OC-1', 'p1', 100, 1000),
      line('f1', 'F-100', 'OC-2', 'p2', 60, 600),
    ];

    const result = reconcile(receipts, sales, lines);
    expect(result.rows).toHaveLength(2);
    for (const row of result.rows) {
      expect(row.estado).toBe('CUADRADA');
      expect(row.invoices).toHaveLength(1);
      expect(row.invoices[0].number).toBe('F-100');
    }
    expect(result.totals.facturadoMonto).toBe(1600);
    expect(result.totals.cuadradas).toBe(2);
  });

  it('acumula varias facturas sobre la misma O/C', () => {
    const receipts = [receipt('OC-1', 'p1', 100, '2026-01-01')];
    const sales = [sale('s1', 'p1', 100, '2026-03-01')];
    const lines = [
      line('f1', 'F-1', 'OC-1', 'p1', 60, 600),
      line('f2', 'F-2', 'OC-1', 'p1', 40, 400),
    ];

    const result = reconcile(receipts, sales, lines);
    const row = result.rows[0];
    expect(row.estado).toBe('CUADRADA');
    expect(row.invoices.map((i) => i.number)).toEqual(['F-1', 'F-2']);
    expect(row.invoices.reduce((n, i) => n + i.units, 0)).toBe(100);
    expect(row.facturadoMonto).toBe(1000);
  });

  it('incluye O/C que solo aparecen en las facturas de Munchy', () => {
    const lines = [line('f1', 'F-9', 'OC-SOLO-FACTURA', 'p1', 30, 300)];
    const result = reconcile([], [], lines);

    expect(result.rows).toHaveLength(1);
    const row = result.rows[0];
    expect(row.entradas).toBe(0);
    expect(row.vendido).toBe(0);
    expect(row.facturado).toBe(30);
    expect(row.estado).toBe('EXCEDIDA');
    expect(row.date).toBeNull();
    expect(result.totals.excedidas).toBe(1);
  });

  it('reporta las ventas con unidades sin OC', () => {
    const receipts = [receipt('OC-1', 'p1', 50, '2026-01-01')];
    const sales = [sale('s1', 'p1', 80, '2026-03-01')];

    const result = reconcile(receipts, sales, []);
    expect(result.unassignedSales).toEqual([
      { saleId: 's1', date: day('2026-03-01'), productId: 'p1', units: 30 },
    ]);
    expect(result.rows[0].vendido).toBe(50);
  });

  it('ordena las filas por fecha de entrada y el detalle por producto', () => {
    const receipts = [
      receipt('OC-B', 'p2', 10, '2026-02-01'),
      receipt('OC-A', 'p1', 10, '2026-01-01'),
      receipt('OC-A', 'p2', 5, '2026-01-01'),
    ];
    const result = reconcile(receipts, [], []);
    expect(result.rows.map((r) => r.oc)).toEqual(['OC-A', 'OC-B']);
    expect(result.rows[0].products.map((p) => p.productId)).toEqual(['p1', 'p2']);
  });
});

describe('filterRows y summarizeRows', () => {
  const receipts = [
    receipt('OC-ALFA', 'p1', 100, '2026-01-01'),
    receipt('OC-BETA', 'p1', 50, '2026-02-01'),
  ];
  const sales = [sale('s1', 'p1', 100, '2026-03-01')];
  const lines = [line('f1', 'F-1', 'OC-BETA', 'p1', 50, 500)];
  const { rows } = reconcile(receipts, sales, lines);

  it('filtra por contenido de O/C', () => {
    const filtered = filterRows(rows, { oc: 'alfa' });
    expect(filtered.map((r) => r.oc)).toEqual(['OC-ALFA']);
  });

  it('filtra por estado y rango de fechas', () => {
    // OC-ALFA vendió sin facturar (PENDIENTE); OC-BETA facturó sin venta (EXCEDIDA).
    expect(filterRows(rows, { estado: 'PENDIENTE' }).map((r) => r.oc)).toEqual(['OC-ALFA']);
    expect(filterRows(rows, { estado: 'EXCEDIDA' }).map((r) => r.oc)).toEqual(['OC-BETA']);
    expect(filterRows(rows, { estado: 'CUADRADA' })).toHaveLength(0);
    expect(filterRows(rows, { from: day('2026-01-15') })).toHaveLength(1);
    expect(filterRows(rows, { to: day('2026-01-15') })).toHaveLength(1);
  });

  it('recalcula totales sobre las filas filtradas', () => {
    const totals = summarizeRows(filterRows(rows, { oc: 'beta' }));
    expect(totals).toMatchObject({ ocs: 1, entradas: 50, vendido: 0, facturado: 50, cuadradas: 0 });
    expect(totals.facturadoMonto).toBe(500);
  });
});
