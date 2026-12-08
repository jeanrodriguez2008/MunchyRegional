import type { Warehouse } from '../../domain/warehouse';

export abstract class WarehouseRepository {
  abstract findAll(search?: string): Promise<Warehouse[]>;
  abstract findById(id: string): Promise<Warehouse | null>;
  abstract findByCode(code: string): Promise<Warehouse | null>;
  abstract save(warehouse: Warehouse): Promise<Warehouse>;
  abstract update(warehouse: Warehouse): Promise<Warehouse>;
  abstract remove(id: string): Promise<void>;
  abstract countUsage(id: string): Promise<number>;
}
