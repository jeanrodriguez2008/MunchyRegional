import { describe, expect, it } from 'vitest';
import { aggregateTotals, buildConciliationRows, type SummaryProductInput } from './summary';

const products: SummaryProductInput[] = [
  {
    id: 'p1',
    code: '410111305',
    description: 'KESITOS 25G 144 UND (12X12)',
    unitsPerBox: 144,
    mangasPerBox: 12,
    unitsPerManga: 12,
  },
  {
    id: 'p2',
    code: '430214114',
    description: 'TOCINETIKAS ORIGINAL 40G 24 UND (4X6)',
    unitsPerBox: 24,
    mangasPerBox: 4,
    unitsPerManga: 6,
  },
];

function totals(values: {
  invInicial?: Record<string, number>;
  despachado?: Record<string, number>;
  devoluciones?: Record<string, number>;
  facturacion?: Record<string, number>;
  inventarioFisico?: Record<string, number>;
}) {
  return {
    invInicial: new Map(Object.entries(values.invInicial ?? {})),
    despachado: new Map(Object.entries(values.despachado ?? {})),
    devoluciones: new Map(Object.entries(values.devoluciones ?? {})),
    facturacion: new Map(Object.entries(values.facturacion ?? {})),
    inventarioFisico: new Map(Object.entries(values.inventarioFisico ?? {})),
  };
}

describe('buildConciliationRows', () => {
  it('aplica la fórmula del Excel: inicial + despachado − devoluciones − facturación − físico', () => {
    const [row] = buildConciliationRows(products, totals({
      invInicial: { p1: 183 * 12 },
      despachado: { p1: 5988 * 12 },
      devoluciones: { p1: 48 * 12 },
      facturacion: { p1: 5427 * 12 },
      inventarioFisico: { p1: 696 * 12 },
    }));

    expect(row.invInicial).toBe(2196);
    expect(row.despachado).toBe(71856);
    expect(row.devoluciones).toBe(576);
    expect(row.facturacion).toBe(65124);
    expect(row.inventarioTeorico).toBe(8352);
    expect(row.inventarioFisico).toBe(8352);
    expect(row.conciliacion).toBe(0);
    expect(row.conciliado).toBe(true);
    expect(row.inventarioTeoricoMangas).toBe(696);
    expect(row.inventarioCajas).toBe(58);
  });

  it('marca descuadre cuando el físico no coincide con el teórico', () => {
    const row = buildConciliationRows(products, totals({
      invInicial: { p2: 211 * 6 },
      despachado: { p2: 13996 * 6 },
      devoluciones: { p2: 216 * 6 },
      facturacion: { p2: 12516 * 6 },
      inventarioFisico: { p2: 1474 * 6 },
    }))[1];

    expect(row.inventarioTeorico).toBe(8850);
    expect(row.inventarioFisico).toBe(8844);
    expect(row.conciliacion).toBe(6);
    expect(row.conciliacionMangas).toBe(1);
    expect(row.conciliado).toBe(false);
  });
});

describe('aggregateTotals', () => {
  it('suma unidades, mangas y descuadres', () => {
    const rows = buildConciliationRows(products, totals({
      invInicial: { p1: 120, p2: 60 },
      despachado: { p1: 1200, p2: 240 },
      devoluciones: { p1: 12, p2: 0 },
      facturacion: { p1: 108, p2: 300 },
      inventarioFisico: { p1: 1200, p2: 10 },
    }));
    const aggregated = aggregateTotals(rows);

    expect(aggregated.skus).toBe(2);
    expect(aggregated.invInicial).toBe(180);
    expect(aggregated.despachado).toBe(1440);
    expect(aggregated.devoluciones).toBe(12);
    expect(aggregated.facturacion).toBe(408);
    expect(aggregated.inventarioFisico).toBe(1210);
    expect(aggregated.skusConMovimiento).toBe(2);
    expect(aggregated.descuadrados).toBe(1);
  });
});
