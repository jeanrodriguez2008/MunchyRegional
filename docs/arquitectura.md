# Arquitectura de MunchyRegional

Este documento explica dónde vive cada responsabilidad del conciliador de inventario en consignación **Munchy ↔ Regional**.

## Regla de negocio

```text
Inventario inicial
+ Despachos de Munchy a PT-REGIONA
− Devoluciones de Regional a Munchy
− Facturación / consumo de Regional
− Inventario físico contado en PT-REGIONA
= Conciliación
```

- `0` = SKU cuadrado.
- Las columnas de trabajo son **mangas** (la unidad del Excel de Regional).
- Cada producto define `unitsPerBox`, `mangasPerBox` y `unitsPerManga`.
- `unitsPerBox = mangasPerBox × unitsPerManga`.

## Capas

### Dominio

- `products/domain/product.ts`: equivalencias de empaque y validaciones.
- `summary/domain/summary.ts`: fórmula de conciliación, totales y conversión a mangas/unidades/cajas.
- `imports/domain/import.parser.ts`: interpretación de las hojas de Regional, fechas `27/07/026`, cajas vs mangas y errores por fila.
- `billing/domain/*`: corte opcional por O/C.

El dominio no importa Nest, Prisma ni ExcelJS.

### Aplicación

Casos de uso y puertos:

- `opening-stocks/application`: inventario inicial.
- `entries/application`: despachos.
- `invoices/application`: facturación/consumo.
- `returns/application`: devoluciones.
- `stock-counts/application`: inventario físico.
- `summary/application`: consolidado y filtros.
- `imports/application`: preview y commit.
- `auth/application`, `users/application`: cuentas y sesiones.

### Infraestructura

- Adaptadores Prisma para cada puerto.
- ExcelJS para leer plantillas y exportar el resumen.
- SQLite local (`backend/prisma/dev.db`) y PostgreSQL para Render/Neon.

### Interfaz

- Controladores Nest con validación Zod.
- Next.js App Router con páginas por módulo.
- TanStack Query para caché e invalidación después de cada carga.
- Componentes UI reutilizables y PWA instalable.

## Flujo de una carga

```text
Excel → ExcelReader → parseImport (dominio)
      → ImportBatch VALIDATED (preview)
      → confirmación → transacción Prisma → COMMITTED
      → invalidación del resumen
```

Si una fila falla, la carga no se confirma. Cada archivo queda auditado.

## Datos del Excel de Regional

| Fuente | Modelo |
| --- | --- |
| `Hoja7` | `OpeningStock` + `OpeningStockLine` |
| `ENTRADAS PT-REGIONA` | `Entry` |
| `FACTURACIÓN` | `InvoiceLine` |
| `DEVOLUCIONES PT-REGIONA` | `ReturnLine` |
| Toma física | `StockCount` + `StockCountLine` |
| `Datos` | `Product` |
| Almacenes de las hojas | `Warehouse` |

## Decisiones

- La facturación se interpreta en mangas porque así está construida la hoja `FACTURACIÓN` (la columna `MANGAS` es igual a `BUL/CJA`).
- Los despachos y devoluciones se interpretan en cajas y se convierten con `mangasPerBox` y `unitsPerBox`.
- Se corrigen alias de almacén del Excel (`20-PTBTO`, `20-PT-CCS`, `GAL-MORII`) al código canónico.
- Las filas en cero de despachos se omiten: no alteran la conciliación.
- La toma física más reciente y el inventario inicial más reciente alimentan el resumen, salvo que el usuario seleccione otra foto.
