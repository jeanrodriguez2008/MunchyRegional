/** Entrada (recepción) agrupada por O/C y producto. */
export interface OcReceipt {
  oc: string;
  date: Date; // primera entrada de la O/C: define el orden FIFO
  productId: string;
  units: number;
}

/** Salida (venta) de Regional lista para asignar a una O/C. */
export interface SaleRecord {
  id: string;
  date: Date;
  productId: string;
  units: number;
  manualOc: string | null; // asignación manual hecha por el usuario; vacío = FIFO
}

/** Línea de la factura que Munchy emite a Regional. */
export interface SupplierLineRecord {
  invoiceId: string;
  number: string;
  date: Date;
  createdAt?: Date;
  oc: string;
  productId: string;
  units: number;
  amount: number;
}

export type AllocationSource = 'MANUAL' | 'FIFO';

/** Una venta puede repartirse entre varias O/C (FIFO); una porción queda en null. */
export interface SaleAllocation {
  saleId: string;
  oc: string | null;
  units: number;
  source: AllocationSource;
}

export type OcEstado = 'SIN_VENTA' | 'CUADRADA' | 'PENDIENTE' | 'EXCEDIDA';

export interface OcProductDetail {
  productId: string;
  entradas: number;
  vendido: number;
  facturado: number;
  saldo: number; // vendido - facturado
}

export interface OcInvoiceRef {
  invoiceId: string;
  number: string;
  date: Date;
  units: number;
  amount: number;
}

export interface OcSaleRef {
  saleId: string;
  date: Date;
  productId: string;
  units: number;
  source: AllocationSource;
}

export interface OcReconciliationRow {
  oc: string;
  date: Date | null; // fecha de la primera entrada de la O/C
  entradas: number;
  vendido: number;
  facturado: number;
  facturadoMonto: number;
  saldo: number; // vendido - facturado: lo que falta facturar
  porVender: number; // entradas - vendido: lo que todavía no se vende
  estado: OcEstado;
  invoices: OcInvoiceRef[];
  products: OcProductDetail[];
  sales: OcSaleRef[];
}

export interface ReconciliationTotals {
  ocs: number;
  entradas: number;
  vendido: number;
  facturado: number;
  facturadoMonto: number;
  saldo: number;
  porVender: number;
  cuadradas: number;
  pendientes: number;
  excedidas: number;
  sinVenta: number;
}

export interface UnassignedSale {
  saleId: string;
  date: Date;
  productId: string;
  units: number;
}

export interface ReconciliationResult {
  rows: OcReconciliationRow[];
  totals: ReconciliationTotals;
  unassignedSales: UnassignedSale[];
  /** Unidades recibidas sin O/C: no participan en el cruce por O/C. */
  entriesWithoutOcUnits: number;
}

/** Montos con 2 decimales: evita el ruido de coma flotante en los totales. */
export function round2(value: number): number {
  return Math.round(value * 100) / 100;
}
