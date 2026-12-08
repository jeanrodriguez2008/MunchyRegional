import type { Product } from '../../domain/product';

export abstract class ProductRepository {
  abstract findAll(search?: string): Promise<Product[]>;
  abstract findById(id: string): Promise<Product | null>;
  abstract findByCode(code: string): Promise<Product | null>;
  abstract findByCodes(codes: string[]): Promise<Product[]>;
  abstract save(product: Product): Promise<Product>;
  abstract update(product: Product): Promise<Product>;
  abstract remove(id: string): Promise<void>;
  abstract countUsage(id: string): Promise<number>;
}
