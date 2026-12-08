import { BusinessRuleError } from '../../shared/domain/errors';

export interface ReturnProps {
  id: string;
  date: Date;
  productId: string;
  productCode: string;
  productDescription: string;
  quantity: number;
  mangas: number;
  unit: string;
  rawQuantity: number;
  sourceWarehouseId: string | null;
  sourceWarehouseCode: string | null;
  targetWarehouseId: string | null;
  targetWarehouseCode: string | null;
  route: string | null;
  docNumber: string | null;
  transferNumber: string | null;
  driver: string | null;
  reason: string | null;
  createdAt: Date;
}

export interface CreateReturnData {
  date: Date;
  productId: string;
  quantity: number;
  mangas: number;
  unit: string;
  rawQuantity: number;
  sourceWarehouseId?: string | null;
  targetWarehouseId?: string | null;
  route?: string | null;
  docNumber?: string | null;
  transferNumber?: string | null;
  driver?: string | null;
  reason?: string | null;
}

/**
 * Devolución/baja por avería. En la conciliación del Excel resta del inventario,
 * porque la mercancía sale del almacén contabilizado (por ejemplo hacia autoventa).
 */
export class Return {
  constructor(private readonly props: ReturnProps) {
    if (!Number.isInteger(props.quantity) || props.quantity <= 0) {
      throw new BusinessRuleError('La cantidad de la devolución debe ser mayor que cero.');
    }
  }

  get id() {
    return this.props.id;
  }
  get quantity() {
    return this.props.quantity;
  }

  toJSON() {
    return { ...this.props };
  }
}

export function buildReturn(data: CreateReturnData): Return {
  return new Return({
    ...data,
    id: '',
    sourceWarehouseId: data.sourceWarehouseId || null,
    targetWarehouseId: data.targetWarehouseId || null,
    route: data.route?.trim() || null,
    docNumber: data.docNumber?.trim() || null,
    transferNumber: data.transferNumber?.trim() || null,
    driver: data.driver?.trim() || null,
    reason: data.reason?.trim() || null,
    productCode: '',
    productDescription: '',
    sourceWarehouseCode: null,
    targetWarehouseCode: null,
    createdAt: new Date(),
  });
}
