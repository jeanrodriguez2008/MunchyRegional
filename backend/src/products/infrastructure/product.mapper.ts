import type { Product as PrismaProduct } from '@prisma/client';
import { Product } from '../domain/product';

export function toDomainProduct(record: PrismaProduct): Product {
  return new Product(record);
}

export function toProductCreateData(product: Product) {
  return {
    code: product.code,
    description: product.description,
    unitsPerBox: product.unitsPerBox,
    mangasPerBox: product.mangasPerBox,
    unitsPerManga: product.unitsPerManga,
    displayUnit: product.displayUnit,
    active: product.active,
  };
}
