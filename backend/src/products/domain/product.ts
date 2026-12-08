import { BusinessRuleError } from '../../shared/domain/errors';

export interface ProductProps {
  id: string;
  code: string;
  description: string;
  unitsPerBox: number;
  mangasPerBox: number;
  unitsPerManga: number;
  displayUnit: string;
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateProductProps {
  code: string;
  description: string;
  unitsPerBox: number;
  mangasPerBox?: number;
  unitsPerManga?: number;
  displayUnit?: string;
  active?: boolean;
}

/** Entidad de dominio: producto de Munchy y sus equivalencias de empaque. */
export class Product {
  constructor(private readonly props: ProductProps) {
    if (!props.code?.trim()) {
      throw new BusinessRuleError('El código del producto es obligatorio.');
    }
    if (!props.description?.trim()) {
      throw new BusinessRuleError('La descripción del producto es obligatoria.');
    }
    if (!Number.isInteger(props.unitsPerBox) || props.unitsPerBox < 1) {
      throw new BusinessRuleError('Las unidades por caja deben ser un entero mayor que cero.');
    }
    if (!Number.isInteger(props.mangasPerBox) || props.mangasPerBox < 1) {
      throw new BusinessRuleError('Las mangas por caja deben ser un entero mayor que cero.');
    }
    if (!Number.isInteger(props.unitsPerManga) || props.unitsPerManga < 1) {
      throw new BusinessRuleError('Las unidades por manga deben ser un entero mayor que cero.');
    }
    if (props.mangasPerBox * props.unitsPerManga > props.unitsPerBox) {
      throw new BusinessRuleError(
        'Las mangas por caja y las unidades por manga no pueden superar las unidades por caja.',
      );
    }
  }

  static create(input: CreateProductProps): Product {
    const now = new Date();
    const unitsPerBox = input.unitsPerBox;
    const mangasPerBox =
      input.mangasPerBox ?? Math.max(1, Math.round(unitsPerBox / (input.unitsPerManga ?? 1)));
    const unitsPerManga =
      input.unitsPerManga ?? Math.max(1, Math.round(unitsPerBox / mangasPerBox));
    return new Product({
      id: '',
      code: input.code.trim(),
      description: input.description.trim(),
      unitsPerBox,
      mangasPerBox,
      unitsPerManga,
      displayUnit: (input.displayUnit ?? 'MANGA').trim().toUpperCase(),
      active: input.active ?? true,
      createdAt: now,
      updatedAt: now,
    });
  }

  withChanges(changes: Partial<CreateProductProps>): Product {
    return new Product({
      ...this.props,
      code: changes.code?.trim() ?? this.props.code,
      description: changes.description?.trim() ?? this.props.description,
      unitsPerBox: changes.unitsPerBox ?? this.props.unitsPerBox,
      mangasPerBox: changes.mangasPerBox ?? this.props.mangasPerBox,
      unitsPerManga: changes.unitsPerManga ?? this.props.unitsPerManga,
      displayUnit: changes.displayUnit?.trim().toUpperCase() ?? this.props.displayUnit,
      active: changes.active ?? this.props.active,
      updatedAt: new Date(),
    });
  }

  get id() {
    return this.props.id;
  }
  get code() {
    return this.props.code;
  }
  get description() {
    return this.props.description;
  }
  get unitsPerBox() {
    return this.props.unitsPerBox;
  }
  get mangasPerBox() {
    return this.props.mangasPerBox;
  }
  get unitsPerManga() {
    return this.props.unitsPerManga;
  }
  get displayUnit() {
    return this.props.displayUnit;
  }
  get active() {
    return this.props.active;
  }
  get createdAt() {
    return this.props.createdAt;
  }
  get updatedAt() {
    return this.props.updatedAt;
  }

  /** Factor de conversión de una unidad de empaque a unidades base. */
  factorFor(unit: string): number | null {
    const normalized = unit.trim().toUpperCase();
    if (['UND', 'UN', 'UNIDAD', 'UNIDADES'].includes(normalized)) return 1;
    if (this.displayUnit && normalized === this.displayUnit.toUpperCase()) {
      return this.unitsPerManga;
    }
    if (['EST', 'ESTUCHE', 'DISPLAY', 'MANGA', 'MANGAS'].includes(normalized)) {
      return this.unitsPerManga;
    }
    if (['CAJA', 'CJA', 'BUL', 'BULTO', 'BX'].includes(normalized)) {
      return this.unitsPerBox;
    }
    return null;
  }

  toJSON() {
    return { ...this.props };
  }
}
