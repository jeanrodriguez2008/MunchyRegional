import type {
  OcEstado,
  OcInvoiceRef,
  OcProductDetail,
  OcReceipt,
  OcReconciliationRow,
  OcSaleRef,
  ReconciliationResult,
  ReconciliationTotals,
  SaleAllocation,
  SaleRecord,
  SupplierLineRecord,
  UnassignedSale,
} from './billing.types';
import { round2 } from './billing.types';

/** Clave de capacidad por O/C y producto. */
function capKey(oc: string, productId: string): string {
  return `${oc}\u0000${productId}`;
}

function cmpStr(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

function cmpDateId(a: { date: Date; id: string }, b: { date: Date; id: string }): number {
  const diff = a.date.getTime() - b.date.getTime();
  return diff !== 0 ? diff : cmpStr(a.id, b.id);
}

/**
 * Reparte las ventas entre O/C.
 *
 * Reglas:
 * 1. La asignación manual del usuario se respeta tal cual y consume la
 *    capacidad de la O/C primero.
 * 2. Las ventas sin O/C se reparten FIFO por producto: primero la O/C más
 *    antigua con saldo disponible (capacidad = entradas − manuales).
 * 3. Las unidades que no alcanzan para ninguna O/C quedan en null ("sin OC").
 *
 * La función es pura y determinista: no lee ni escribe estado.
 */
export function allocateSalesFifo(receipts: OcReceipt[], sales: SaleRecord[]): SaleAllocation[] {
  // Capacidad disponible por (O/C, producto): entradas totales.
  const capacity = new Map<string, number>();
  for (const receipt of receipts) {
    if (!receipt.oc || receipt.units <= 0) continue;
    const key = capKey(receipt.oc, receipt.productId);
    capacity.set(key, (capacity.get(key) ?? 0) + receipt.units);
  }

  const allocations: SaleAllocation[] = [];
  const fifoSales: SaleRecord[] = [];

  // 1) Manuales: consumen capacidad antes que el FIFO.
  for (const sale of sales) {
    if (sale.units <= 0) continue;
    if (sale.manualOc) {
      const key = capKey(sale.manualOc, sale.productId);
      capacity.set(key, (capacity.get(key) ?? 0) - sale.units);
      allocations.push({ saleId: sale.id, oc: sale.manualOc, units: sale.units, source: 'MANUAL' });
    } else {
      fifoSales.push(sale);
    }
  }

  // Índice de O/C por producto, ordenado por fecha (más antigua primero).
  const ocsByProduct = new Map<string, { oc: string; date: number }[]>();
  const seen = new Set<string>();
  for (const receipt of receipts) {
    if (!receipt.oc || receipt.units <= 0) continue;
    const key = capKey(receipt.oc, receipt.productId);
    if (seen.has(key)) continue;
    seen.add(key);
    const list = ocsByProduct.get(receipt.productId) ?? [];
    list.push({ oc: receipt.oc, date: receipt.date.getTime() });
    ocsByProduct.set(receipt.productId, list);
  }
  for (const list of ocsByProduct.values()) {
    list.sort((a, b) => a.date - b.date || cmpStr(a.oc, b.oc));
  }

  // 2) FIFO: ventas más antiguas primero, reparto sobre las O/C con saldo.
  fifoSales.sort(cmpDateId);
  for (const sale of fifoSales) {
    let pending = sale.units;
    for (const entry of ocsByProduct.get(sale.productId) ?? []) {
      if (pending <= 0) break;
      const key = capKey(entry.oc, sale.productId);
      const available = capacity.get(key) ?? 0;
      if (available <= 0) continue;
      const take = Math.min(available, pending);
      capacity.set(key, available - take);
      pending -= take;
      allocations.push({ saleId: sale.id, oc: entry.oc, units: take, source: 'FIFO' });
    }
    // 3) Lo que no entró en ninguna O/C queda sin asignar.
    if (pending > 0) {
      allocations.push({ saleId: sale.id, oc: null, units: pending, source: 'FIFO' });
    }
  }

  return allocations;
}

/** Estado de conciliación de una O/C (o de un producto dentro de ella). */
export function estadoDe(vendido: number, facturado: number): OcEstado {
  if (vendido === 0 && facturado === 0) return 'SIN_VENTA';
  if (facturado === vendido) return 'CUADRADA';
  return facturado < vendido ? 'PENDIENTE' : 'EXCEDIDA';
}

export interface ReconcileOptions {
  /** Unidades recibidas sin O/C: quedan fuera del cruce por O/C. */
  entriesWithoutOcUnits?: number;
}

/**
 * Cruza entradas (por O/C), ventas (asignadas) y facturas de Munchy para
 * armar la conciliación del corte de facturación.
 *
 * saldo = vendido − facturado (lo que falta facturar)
 * porVender = entradas − vendido (lo que todavía no se vende)
 */
export function reconcile(
  receipts: OcReceipt[],
  sales: SaleRecord[],
  supplierLines: SupplierLineRecord[],
  options: ReconcileOptions = {},
): ReconciliationResult {
  const allocations = allocateSalesFifo(receipts, sales);
  const saleById = new Map(sales.map((sale) => [sale.id, sale]));

  const ocs = new Set<string>();
  const productsByOc = new Map<string, Set<string>>();
  const trackProduct = (oc: string, productId: string) => {
    const set = productsByOc.get(oc) ?? new Set<string>();
    set.add(productId);
    productsByOc.set(oc, set);
  };

  // Entradas por O/C y producto (y fecha de la primera entrada de la O/C).
  const entradasByOc = new Map<string, number>();
  const entradasByProduct = new Map<string, number>();
  const receiptDateByOc = new Map<string, number>();
  for (const receipt of receipts) {
    if (!receipt.oc || receipt.units <= 0) continue;
    ocs.add(receipt.oc);
    trackProduct(receipt.oc, receipt.productId);
    entradasByOc.set(receipt.oc, (entradasByOc.get(receipt.oc) ?? 0) + receipt.units);
    const key = capKey(receipt.oc, receipt.productId);
    entradasByProduct.set(key, (entradasByProduct.get(key) ?? 0) + receipt.units);
    const time = receipt.date.getTime();
    const current = receiptDateByOc.get(receipt.oc);
    if (current === undefined || time < current) receiptDateByOc.set(receipt.oc, time);
  }

  // Ventas asignadas por O/C y producto.
  const vendidoByOc = new Map<string, number>();
  const vendidoByProduct = new Map<string, number>();
  const salesByOc = new Map<string, OcSaleRef[]>();
  for (const allocation of allocations) {
    if (!allocation.oc) continue;
    const sale = saleById.get(allocation.saleId);
    if (!sale) continue;
    ocs.add(allocation.oc);
    trackProduct(allocation.oc, sale.productId);
    vendidoByOc.set(allocation.oc, (vendidoByOc.get(allocation.oc) ?? 0) + allocation.units);
    const key = capKey(allocation.oc, sale.productId);
    vendidoByProduct.set(key, (vendidoByProduct.get(key) ?? 0) + allocation.units);
    const list = salesByOc.get(allocation.oc) ?? [];
    list.push({
      saleId: sale.id,
      date: sale.date,
      productId: sale.productId,
      units: allocation.units,
      source: allocation.source,
    });
    salesByOc.set(allocation.oc, list);
  }

  // Facturas de Munchy por O/C y producto.
  const facturadoByOc = new Map<string, number>();
  const facturadoByProduct = new Map<string, number>();
  const montoByOc = new Map<string, number>();
  const invoicesByOc = new Map<string, Map<string, OcInvoiceRef>>();
  for (const line of supplierLines) {
    if (!line.oc) continue;
    ocs.add(line.oc);
    trackProduct(line.oc, line.productId);
    facturadoByOc.set(line.oc, (facturadoByOc.get(line.oc) ?? 0) + line.units);
    const key = capKey(line.oc, line.productId);
    facturadoByProduct.set(key, (facturadoByProduct.get(key) ?? 0) + line.units);
    montoByOc.set(line.oc, (montoByOc.get(line.oc) ?? 0) + line.amount);

    const byInvoice = invoicesByOc.get(line.oc) ?? new Map<string, OcInvoiceRef>();
    const existing = byInvoice.get(line.invoiceId);
    if (existing) {
      existing.units += line.units;
      existing.amount = round2(existing.amount + line.amount);
    } else {
      byInvoice.set(line.invoiceId, {
        invoiceId: line.invoiceId,
        number: line.number,
        date: line.date,
        units: line.units,
        amount: round2(line.amount),
      });
    }
    invoicesByOc.set(line.oc, byInvoice);
  }

  // Filas por O/C.
  const rows: OcReconciliationRow[] = [];
  for (const oc of ocs) {
    const products: OcProductDetail[] = [];
    for (const productId of productsByOc.get(oc) ?? []) {
      const key = capKey(oc, productId);
      const entradas = entradasByProduct.get(key) ?? 0;
      const vendido = vendidoByProduct.get(key) ?? 0;
      const facturado = facturadoByProduct.get(key) ?? 0;
      products.push({ productId, entradas, vendido, facturado, saldo: vendido - facturado });
    }
    products.sort((a, b) => cmpStr(a.productId, b.productId));

    const entradas = entradasByOc.get(oc) ?? 0;
    const vendido = vendidoByOc.get(oc) ?? 0;
    const facturado = facturadoByOc.get(oc) ?? 0;
    const receiptTime = receiptDateByOc.get(oc);

    const invoices = [...(invoicesByOc.get(oc)?.values() ?? [])].sort(
      (a, b) => cmpDateId({ date: a.date, id: a.number }, { date: b.date, id: b.number }),
    );
    const saleRefs = (salesByOc.get(oc) ?? []).sort((a, b) =>
      cmpDateId({ date: a.date, id: a.saleId }, { date: b.date, id: b.saleId }),
    );

    rows.push({
      oc,
      date: receiptTime === undefined ? null : new Date(receiptTime),
      entradas,
      vendido,
      facturado,
      facturadoMonto: round2(montoByOc.get(oc) ?? 0),
      saldo: vendido - facturado,
      porVender: entradas - vendido,
      estado: estadoDe(vendido, facturado),
      invoices,
      products,
      sales: saleRefs,
    });
  }

  rows.sort((a, b) => {
    const aTime = a.date?.getTime();
    const bTime = b.date?.getTime();
    if (aTime !== undefined && bTime !== undefined && aTime !== bTime) return aTime - bTime;
    if (aTime === undefined && bTime !== undefined) return 1; // sin fecha al final
    if (aTime !== undefined && bTime === undefined) return -1;
    return cmpStr(a.oc, b.oc);
  });

  // Ventas con unidades que no entraron en ninguna O/C.
  const nullUnits = new Map<string, number>();
  for (const allocation of allocations) {
    if (allocation.oc !== null) continue;
    nullUnits.set(allocation.saleId, (nullUnits.get(allocation.saleId) ?? 0) + allocation.units);
  }
  const unassignedSales: UnassignedSale[] = [];
  for (const [saleId, units] of nullUnits) {
    const sale = saleById.get(saleId);
    if (!sale) continue;
    unassignedSales.push({ saleId, date: sale.date, productId: sale.productId, units });
  }
  unassignedSales.sort((a, b) => cmpDateId({ date: a.date, id: a.saleId }, { date: b.date, id: b.saleId }));

  return {
    rows,
    totals: summarizeRows(rows),
    unassignedSales,
    entriesWithoutOcUnits: Math.max(0, options.entriesWithoutOcUnits ?? 0),
  };
}

/** Totales de un conjunto de filas (permite resumir después de filtrar). */
export function summarizeRows(rows: OcReconciliationRow[]): ReconciliationTotals {
  const totals: ReconciliationTotals = {
    ocs: rows.length,
    entradas: 0,
    vendido: 0,
    facturado: 0,
    facturadoMonto: 0,
    saldo: 0,
    porVender: 0,
    cuadradas: 0,
    pendientes: 0,
    excedidas: 0,
    sinVenta: 0,
  };
  for (const row of rows) {
    totals.entradas += row.entradas;
    totals.vendido += row.vendido;
    totals.facturado += row.facturado;
    totals.facturadoMonto += row.facturadoMonto;
    totals.saldo += row.saldo;
    totals.porVender += row.porVender;
    if (row.estado === 'CUADRADA') totals.cuadradas++;
    else if (row.estado === 'PENDIENTE') totals.pendientes++;
    else if (row.estado === 'EXCEDIDA') totals.excedidas++;
    else totals.sinVenta++;
  }
  totals.facturadoMonto = round2(totals.facturadoMonto);
  return totals;
}

export interface ReconciliationRowFilters {
  /** Contenido parcial de la O/C (sin distinción de mayúsculas). */
  oc?: string;
  estado?: OcEstado;
  from?: Date;
  to?: Date;
}

/** Filtra filas de conciliación; los totales se recalculan con summarizeRows. */
export function filterRows(
  rows: OcReconciliationRow[],
  filters: ReconciliationRowFilters = {},
): OcReconciliationRow[] {
  const term = filters.oc?.trim().toLowerCase();
  return rows.filter((row) => {
    if (term && !row.oc.toLowerCase().includes(term)) return false;
    if (filters.estado && row.estado !== filters.estado) return false;
    if (filters.from && (!row.date || row.date < filters.from)) return false;
    if (filters.to && (!row.date || row.date > filters.to)) return false;
    return true;
  });
}
