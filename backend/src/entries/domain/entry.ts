import { BusinessRuleError } from '../../shared/domain/errors';

export interface EntryProps {
  id: string;
  date: Date;
  oc: string | null;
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
  notes: string | null;
  createdAt: Date;
}

export interface CreateEntryData {
  date: Date;
  oc?: string | null;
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
  notes?: string | null;
}

/** Entidad de dominio: despacho de Munchy al inventario en consignación. */
export class Entry {
  constructor(private readonly props: EntryProps) {
    if (!Number.isInteger(props.quantity) || props.quantity <= 0) {
      throw new BusinessRuleError('La cantidad de entrada debe ser mayor que cero.');
    }
    if (Number.isNaN(props.date.getTime())) {
      throw new BusinessRuleError('La fecha de la entrada no es válida.');
    }
  }

  get id() {
    return this.props.id;
  }
  get productId() {
    return this.props.productId;
  }
  get quantity() {
    return this.props.quantity;
  }

  toJSON() {
    return { ...this.props };
  }
}

export function buildEntry(data: CreateEntryData): Entry {
  return new Entry({
    id: '',
    date: data.date,
    oc: data.oc?.trim() || null,
    productId: data.productId,
    productCode: '',
    productDescription: '',
    quantity: data.quantity,
    mangas: data.mangas,
    unit: data.unit,
    rawQuantity: data.rawQuantity,
    sourceWarehouseId: data.sourceWarehouseId ?? null,
    sourceWarehouseCode: null,
    targetWarehouseId: data.targetWarehouseId ?? null,
    targetWarehouseCode: null,
    route: data.route ?? null,
    docNumber: data.docNumber ?? null,
    transferNumber: data.transferNumber ?? null,
    driver: data.driver ?? null,
    notes: data.notes?.trim() || null,
    createdAt: new Date(),
  });
}
