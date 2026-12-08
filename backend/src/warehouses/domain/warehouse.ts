import { BusinessRuleError } from '../../shared/domain/errors';

export const WAREHOUSE_KINDS = ['REGIONAL', 'MUNCHY', 'OTRO'] as const;

export interface WarehouseProps {
  id: string;
  code: string;
  name: string;
  kind: string;
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface WarehouseInput {
  code: string;
  name: string;
  kind?: string;
  active?: boolean;
}

export class Warehouse {
  constructor(private readonly props: WarehouseProps) {
    if (!props.code?.trim()) {
      throw new BusinessRuleError('El código del almacén es obligatorio.');
    }
    if (!props.name?.trim()) {
      throw new BusinessRuleError('El nombre del almacén es obligatorio.');
    }
    if (!WAREHOUSE_KINDS.includes(props.kind as (typeof WAREHOUSE_KINDS)[number])) {
      throw new BusinessRuleError('El tipo de almacén no es válido.');
    }
  }

  static create(input: WarehouseInput): Warehouse {
    const now = new Date();
    return new Warehouse({
      id: '',
      code: input.code.trim().toUpperCase(),
      name: input.name.trim(),
      kind: (input.kind ?? 'OTRO').toUpperCase(),
      active: input.active ?? true,
      createdAt: now,
      updatedAt: now,
    });
  }

  withChanges(changes: Partial<WarehouseInput>): Warehouse {
    return new Warehouse({
      ...this.props,
      code: changes.code?.trim().toUpperCase() ?? this.props.code,
      name: changes.name?.trim() ?? this.props.name,
      kind: changes.kind?.toUpperCase() ?? this.props.kind,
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
  get name() {
    return this.props.name;
  }
  get kind() {
    return this.props.kind;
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

  toJSON() {
    return { ...this.props };
  }
}
