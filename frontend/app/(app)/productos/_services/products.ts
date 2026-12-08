import { api } from '@/lib/api';
import type { Product } from '@/lib/types';
import type { ProductFormValues } from '../_schemas/product';

export function listProducts() {
  return api.get<Product[]>('/products');
}

export function createProduct(values: ProductFormValues) {
  return api.post<Product>('/products', values);
}

export function updateProduct(id: string, values: Partial<ProductFormValues>) {
  return api.patch<Product>(`/products/${id}`, values);
}

export function deleteProduct(id: string) {
  return api.delete<{ deleted: boolean }>(`/products/${id}`);
}
