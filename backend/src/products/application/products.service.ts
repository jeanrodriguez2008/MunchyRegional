import { Injectable } from '@nestjs/common';
import { ConflictError, NotFoundError } from '../../shared/domain/errors';
import { Product, type CreateProductProps } from '../domain/product';
import { ProductRepository } from './ports/product.repository';

@Injectable()
export class ProductsService {
  constructor(private readonly products: ProductRepository) {}

  async list(search?: string) {
    const products = await this.products.findAll(search);
    return products.map((product) => product.toJSON());
  }

  async create(input: CreateProductProps) {
    const normalizedCode = input.code.trim();
    const existing = await this.products.findByCode(normalizedCode);
    if (existing) {
      throw new ConflictError(`Ya existe un producto con el código ${normalizedCode}.`);
    }
    const product = await this.products.save(Product.create({ ...input, code: normalizedCode }));
    return product.toJSON();
  }

  async update(id: string, changes: Partial<CreateProductProps>) {
    const current = await this.products.findById(id);
    if (!current) throw new NotFoundError('El producto no existe.');

    if (changes.code && changes.code.trim() !== current.code) {
      const duplicated = await this.products.findByCode(changes.code.trim());
      if (duplicated) {
        throw new ConflictError(`Ya existe un producto con el código ${changes.code.trim()}.`);
      }
    }

    const updated = await this.products.update(current.withChanges(changes));
    return updated.toJSON();
  }

  async remove(id: string) {
    const current = await this.products.findById(id);
    if (!current) throw new NotFoundError('El producto no existe.');

    const usage = await this.products.countUsage(id);
    if (usage > 0) {
      throw new ConflictError(
        'No se puede eliminar: el producto tiene movimientos o inventario asociado. Puedes desactivarlo.',
      );
    }
    await this.products.remove(id);
    return { deleted: true };
  }
}
