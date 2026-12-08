'use client';

import { useQuery } from '@tanstack/react-query';
import { Search } from 'lucide-react';
import { Input, Select } from '@/components/ui/field';
import { api } from '@/lib/api';
import type { Product } from '@/lib/types';

export function RecordFilterBar({
  search,
  productId,
  from,
  to,
  searchPlaceholder,
  onSearchChange,
  onProductChange,
  onFromChange,
  onToChange,
}: {
  search: string;
  productId: string;
  from: string;
  to: string;
  searchPlaceholder: string;
  onSearchChange: (value: string) => void;
  onProductChange: (value: string) => void;
  onFromChange: (value: string) => void;
  onToChange: (value: string) => void;
}) {
  const productsQuery = useQuery({
    queryKey: ['products'],
    queryFn: () => api.get<Product[]>('/products'),
  });

  return (
    <div className="w-full space-y-1">
      <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_220px_140px_140px]">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-400" />
          <Input
            value={search}
            onChange={(event) => onSearchChange(event.target.value)}
            placeholder={searchPlaceholder}
            className="h-9 pl-8 text-xs"
            aria-label="Buscar registros"
          />
        </div>
        <Select
          value={productId}
          onChange={(event) => onProductChange(event.target.value)}
          disabled={productsQuery.isLoading || productsQuery.isError}
          className="h-9 text-xs"
          aria-label="Filtrar por artículo"
        >
          <option value="">Todos los artículos</option>
          {(productsQuery.data ?? []).map((product) => (
            <option key={product.id} value={product.id}>
              {product.code} · {product.description}
            </option>
          ))}
        </Select>
        <Input
          type="date"
          value={from}
          onChange={(event) => onFromChange(event.target.value)}
          className="h-9 text-xs"
          aria-label="Desde"
        />
        <Input
          type="date"
          value={to}
          onChange={(event) => onToChange(event.target.value)}
          className="h-9 text-xs"
          aria-label="Hasta"
        />
      </div>
      {productsQuery.isError ? (
        <p className="text-[11px] text-red-600">
          No se pudo cargar la lista de artículos para filtrar.
        </p>
      ) : null}
    </div>
  );
}
