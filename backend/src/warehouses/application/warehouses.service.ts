import { Injectable } from '@nestjs/common';
import { ConflictError, NotFoundError } from '../../shared/domain/errors';
import { Warehouse, type WarehouseInput } from '../domain/warehouse';
import { WarehouseRepository } from './ports/warehouse.repository';

@Injectable()
export class WarehousesService {
  constructor(private readonly warehouses: WarehouseRepository) {}

  async list(search?: string) {
    return (await this.warehouses.findAll(search)).map((warehouse) => warehouse.toJSON());
  }

  async create(input: WarehouseInput) {
    const code = input.code.trim().toUpperCase();
    if (await this.warehouses.findByCode(code)) {
      throw new ConflictError(`Ya existe un almacén con el código ${code}.`);
    }
    const warehouse = await this.warehouses.save(Warehouse.create({ ...input, code }));
    return warehouse.toJSON();
  }

  async update(id: string, changes: Partial<WarehouseInput>) {
    const current = await this.warehouses.findById(id);
    if (!current) throw new NotFoundError('El almacén no existe.');

    if (changes.code && changes.code.trim().toUpperCase() !== current.code) {
      const duplicated = await this.warehouses.findByCode(changes.code);
      if (duplicated) {
        throw new ConflictError(`Ya existe un almacén con el código ${changes.code}.`);
      }
    }

    return (await this.warehouses.update(current.withChanges(changes))).toJSON();
  }

  async remove(id: string) {
    const current = await this.warehouses.findById(id);
    if (!current) throw new NotFoundError('El almacén no existe.');
    if ((await this.warehouses.countUsage(id)) > 0) {
      throw new ConflictError(
        'No se puede eliminar: el almacén tiene movimientos o inventario asociado. Puedes desactivarlo.',
      );
    }
    await this.warehouses.remove(id);
    return { deleted: true };
  }
}
