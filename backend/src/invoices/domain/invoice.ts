import { BusinessRuleError } from '../../shared/domain/errors';

export interface InvoiceProps {
  id: string;
  date: Date;
  productId: string;
  productCode: string;
  productDescription: string;
  unit: string;
  quantity: number;
  totalUnits: number;
  client: string | null;
  docNumber: string | null;
  transferNumber: string | null;
  route: string | null;
  warehouseId: string | null;
  warehouseCode: string | null;
  oc: string | null; // O/C asignada manualmente al consumo (vacío = FIFO)
  status: string;
  reason: string | null;
  createdAt: Date;
}

export interface CreateInvoiceData {
  date: Date;
  productId: string;
  unit: string;
  quantity: number;
  totalUnits: number;
  client?: string | null;
  docNumber?: string | null;
  transferNumber?: string | null;
  route?: string | null;
  warehouseId?: string | null;
  oc?: string | null;
  status?: string;
  reason?: string | null;
}

/** Salida facturada: descuenta unidades del inventario. */
export class Invoice {
  constructor(private readonly props: InvoiceProps) {
    if (!Number.isInteger(props.totalUnits) || props.totalUnits <= 0) {
      throw new BusinessRuleError('El total de unidades facturadas debe ser mayor que cero.');
    }
    if (props.quantity <= 0) {
      throw new BusinessRuleError('La cantidad facturada debe ser mayor que cero.');
    }
  }

  get id() {
    return this.props.id;
  }
  get totalUnits() {
    return this.props.totalUnits;
  }

  toJSON() {
    return { ...this.props };
  }
}

export function buildInvoice(data: CreateInvoiceData): Invoice {
  return new Invoice({
    ...data,
    id: '',
    warehouseId: data.warehouseId ?? null,
    oc: data.oc?.trim() || null,
    client: data.client?.trim() || null,
    docNumber: data.docNumber?.trim() || null,
    transferNumber: data.transferNumber?.trim() || null,
    route: data.route?.trim() || null,
    reason: data.reason?.trim() || null,
    status: data.status?.trim() || 'Contabilizado',
    productCode: '',
    productDescription: '',
    warehouseCode: null,
    createdAt: new Date(),
  });
}
