export interface SummaryProductInput {
  id: string;
  code: string;
  description: string;
  unitsPerBox: number;
  mangasPerBox: number;
  unitsPerManga: number;
}

export interface ConciliationRow {
  productId: string;
  code: string;
  description: string;
  unitsPerBox: number;
  mangasPerBox: number;
  unitsPerManga: number;
  invInicial: number;
  despachado: number;
  devoluciones: number;
  facturacion: number;
  inventarioFisico: number;
  inventarioTeorico: number;
  conciliacion: number;
  invInicialMangas: number;
  despachadoMangas: number;
  devolucionesMangas: number;
  facturacionMangas: number;
  inventarioFisicoMangas: number;
  inventarioTeoricoMangas: number;
  conciliacionMangas: number;
  inventarioCajas: number;
  conciliado: boolean;
}

export interface ConciliationTotals {
  invInicial: number;
  despachado: number;
  devoluciones: number;
  facturacion: number;
  inventarioFisico: number;
  inventarioTeorico: number;
  conciliacion: number;
  invInicialMangas: number;
  despachadoMangas: number;
  devolucionesMangas: number;
  facturacionMangas: number;
  inventarioFisicoMangas: number;
  inventarioTeoricoMangas: number;
  conciliacionMangas: number;
  inventarioCajas: number;
  skus: number;
  skusConMovimiento: number;
  descuadrados: number;
}

const safeDiv = (value: number, divisor: number) => (divisor > 0 ? value / divisor : 0);

/**
 * Regla central del conciliador de consignación Munchy ↔ Regional:
 *
 *   Inventario inicial + Despachado − Devoluciones − Facturación
 *   − Inventario físico = Conciliación
 *
 * El inventario teórico es lo que debería existir en PT-REGIONA; la toma
 * física es la foto real. Conciliación = 0 significa que el SKU cuadra.
 */
export function buildConciliationRows(
  products: SummaryProductInput[],
  totals: {
    invInicial: Map<string, number>;
    despachado: Map<string, number>;
    devoluciones: Map<string, number>;
    facturacion: Map<string, number>;
    inventarioFisico: Map<string, number>;
  },
): ConciliationRow[] {
  return products.map((product) => {
    const invInicial = totals.invInicial.get(product.id) ?? 0;
    const despachado = totals.despachado.get(product.id) ?? 0;
    const devoluciones = totals.devoluciones.get(product.id) ?? 0;
    const facturacion = totals.facturacion.get(product.id) ?? 0;
    const inventarioFisico = totals.inventarioFisico.get(product.id) ?? 0;
    const inventarioTeorico = invInicial + despachado - devoluciones - facturacion;
    const conciliacion = inventarioTeorico - inventarioFisico;
    const unitsPerManga = Math.max(1, product.unitsPerManga);
    const unitsPerBox = Math.max(1, product.unitsPerBox);
    return {
      productId: product.id,
      code: product.code,
      description: product.description,
      unitsPerBox: product.unitsPerBox,
      mangasPerBox: product.mangasPerBox,
      unitsPerManga: product.unitsPerManga,
      invInicial,
      despachado,
      devoluciones,
      facturacion,
      inventarioFisico,
      inventarioTeorico,
      conciliacion,
      invInicialMangas: safeDiv(invInicial, unitsPerManga),
      despachadoMangas: safeDiv(despachado, unitsPerManga),
      devolucionesMangas: safeDiv(devoluciones, unitsPerManga),
      facturacionMangas: safeDiv(facturacion, unitsPerManga),
      inventarioFisicoMangas: safeDiv(inventarioFisico, unitsPerManga),
      inventarioTeoricoMangas: safeDiv(inventarioTeorico, unitsPerManga),
      conciliacionMangas: safeDiv(conciliacion, unitsPerManga),
      inventarioCajas: safeDiv(inventarioFisico, unitsPerBox),
      conciliado: conciliacion === 0,
    };
  });
}

export function aggregateTotals(rows: ConciliationRow[]): ConciliationTotals {
  const totals = rows.reduce(
    (accumulator, row) => ({
      invInicial: accumulator.invInicial + row.invInicial,
      despachado: accumulator.despachado + row.despachado,
      devoluciones: accumulator.devoluciones + row.devoluciones,
      facturacion: accumulator.facturacion + row.facturacion,
      inventarioFisico: accumulator.inventarioFisico + row.inventarioFisico,
      inventarioTeorico: accumulator.inventarioTeorico + row.inventarioTeorico,
      conciliacion: accumulator.conciliacion + row.conciliacion,
      invInicialMangas: accumulator.invInicialMangas + row.invInicialMangas,
      despachadoMangas: accumulator.despachadoMangas + row.despachadoMangas,
      devolucionesMangas: accumulator.devolucionesMangas + row.devolucionesMangas,
      facturacionMangas: accumulator.facturacionMangas + row.facturacionMangas,
      inventarioFisicoMangas: accumulator.inventarioFisicoMangas + row.inventarioFisicoMangas,
      inventarioTeoricoMangas: accumulator.inventarioTeoricoMangas + row.inventarioTeoricoMangas,
      conciliacionMangas: accumulator.conciliacionMangas + row.conciliacionMangas,
      inventarioCajas: accumulator.inventarioCajas + row.inventarioCajas,
      skusConMovimiento:
        accumulator.skusConMovimiento +
        (row.invInicial || row.despachado || row.devoluciones || row.facturacion || row.inventarioFisico
          ? 1
          : 0),
      descuadrados: accumulator.descuadrados + (row.conciliado ? 0 : 1),
    }),
    {
      invInicial: 0,
      despachado: 0,
      devoluciones: 0,
      facturacion: 0,
      inventarioFisico: 0,
      inventarioTeorico: 0,
      conciliacion: 0,
      invInicialMangas: 0,
      despachadoMangas: 0,
      devolucionesMangas: 0,
      facturacionMangas: 0,
      inventarioFisicoMangas: 0,
      inventarioTeoricoMangas: 0,
      conciliacionMangas: 0,
      inventarioCajas: 0,
      skusConMovimiento: 0,
      descuadrados: 0,
    },
  );

  return { ...totals, skus: rows.length };
}
