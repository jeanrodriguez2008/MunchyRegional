import { BusinessRuleError } from '../../shared/domain/errors';

export interface SupplierInvoiceLineProps {
  id: string;
  oc: string; // O/C de Regional a Munchy que cubre esta línea
  productId: string;
  productCode: string;
  productDescription: string;
  quantity: number; // unidades normalizadas facturadas
  unit: string;
  rawQuantity: number; // cantidad en la unidad declarada
  amount: number; // monto USD de la línea
}

export interface SupplierInvoiceProps {
  id: string;
  supplier: string;
  number: string;
  date: Date;
  periodFrom: Date | null;
  periodTo: Date | null;
  status: string; // ACTIVA | ANULADA
  notes: string | null;
  annulReason: string | null;
  annulledAt: Date | null;
  annulledBy: string | null;
  createdAt: Date;
  updatedAt: Date;
  lines: SupplierInvoiceLineProps[];
}

export interface CreateSupplierInvoiceLineData {
  oc: string;
  productId: string;
  quantity: number; // unidades normalizadas
  unit: string;
  rawQuantity: number;
  amount: number;
}

export interface CreateSupplierInvoiceData {
  supplier?: string;
  number: string;
  date: Date;
  periodFrom?: Date | null;
  periodTo?: Date | null;
  status?: string;
  notes?: string | null;
  lines: CreateSupplierInvoiceLineData[];
}

/**
 * Factura que Munchy emite a Regional en el esquema de consignación: cubre una
 * o varias O/C y cada línea registra producto, unidades y monto.
 */
export class SupplierInvoice {
  constructor(private readonly props: SupplierInvoiceProps) {
    if (!props.number?.trim()) {
      throw new BusinessRuleError('El número de factura es obligatorio.');
    }
    if (!props.lines?.length) {
      throw new BusinessRuleError('La factura debe tener al menos una línea.');
    }
    if (props.periodFrom && props.periodTo && props.periodFrom > props.periodTo) {
      throw new BusinessRuleError('El periodo inicial no puede ser posterior al final.');
    }
    for (const line of props.lines) {
      if (!line.oc?.trim()) {
        throw new BusinessRuleError('Cada línea de la factura debe indicar la O/C.');
      }
      if (!Number.isInteger(line.quantity) || line.quantity <= 0) {
        throw new BusinessRuleError('Las unidades facturadas por línea deben ser mayor que cero.');
      }
      if (!(line.amount > 0)) {
        throw new BusinessRuleError('El monto de cada línea debe ser mayor que cero.');
      }
    }
  }

  get id() {
    return this.props.id;
  }
  get number() {
    return this.props.number;
  }
  get status() {
    return this.props.status;
  }

  toJSON() {
    return { ...this.props, lines: [...this.props.lines] };
  }
}

export function buildSupplierInvoice(data: CreateSupplierInvoiceData): SupplierInvoice {
  return new SupplierInvoice({
    id: '',
    supplier: (data.supplier ?? 'MUNCHY').trim().toUpperCase() || 'MUNCHY',
    number: data.number.trim(),
    date: data.date,
    periodFrom: data.periodFrom ?? null,
    periodTo: data.periodTo ?? null,
    status: data.status?.trim() || 'ACTIVA',
    notes: data.notes?.trim() || null,
    annulReason: null,
    annulledAt: null,
    annulledBy: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    lines: data.lines.map((line) => ({
      id: '',
      oc: line.oc.trim(),
      productId: line.productId,
      productCode: '',
      productDescription: '',
      quantity: line.quantity,
      unit: line.unit,
      rawQuantity: line.rawQuantity,
      amount: Math.round(line.amount * 100) / 100,
    })),
  });
}
