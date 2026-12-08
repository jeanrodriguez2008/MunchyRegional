# MunchyRegional · Conciliador de Inventario

[![CI](https://github.com/jeanrodriguez2008/MunchyRegional/actions/workflows/ci.yml/badge.svg)](https://github.com/jeanrodriguez2008/MunchyRegional/actions/workflows/ci.yml)
[![Tests](https://img.shields.io/badge/tests-97%20passing-brightgreen)](README.md#5-pruebas-y-verificación)
[![Next.js](https://img.shields.io/badge/Next.js-15-black?logo=next.js)](https://nextjs.org/)
[![NestJS](https://img.shields.io/badge/NestJS-11-E0234E?logo=nestjs)](https://nestjs.com/)
[![Prisma](https://img.shields.io/badge/Prisma-6-2D3748?logo=prisma)](https://www.prisma.io/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![pnpm](https://img.shields.io/badge/pnpm-10-F69220?logo=pnpm)](https://pnpm.io/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

Sistema web para **controlar y conciliar el inventario en consignación entre Munchy y Cervecería Regional**. Está construido adaptando la arquitectura completa del conciliador Munchy–Gomby (Next.js + NestJS + Prisma) a los movimientos y fórmulas del archivo **`Control de Inv Regional.xlsx`**.

La consignación funciona así:

1. Munchy despacha producto al depósito **PT-REGIONA** de Regional.
2. Regional consume/factura ese producto en mangas.
3. Regional devuelve a Munchy lo que no vendió, lo averiado o lo no solicitado.
4. Ambos concilian el saldo teórico contra una toma física en PT-REGIONA.

---

## 1. Análisis del Excel `Control de Inv Regional.xlsx`

El archivo tiene 6 hojas. Estas son las que alimentan el sistema:

| Hoja | Contenido | Uso en el sistema |
| --- | --- | --- |
| `ENTRADAS PT-REGIONA` | 3.017 despachos de Munchy: fecha, código, `BUL/CJA`, almacén de salida/destino, ruta, N° doc, N° TRF, chofer | Módulo **Despachos / Entradas** |
| `DEVOLUCIONES PT-REGIONA ` | 100 retornos de Regional a Munchy con motivo | Módulo **Devoluciones** |
| `FACTURACIÓN` | 488 líneas de consumo/facturación de Regional | Módulo **Facturación Regional** |
| `RESUMEN` | 98 SKU con inventario inicial, despachado, devoluciones, facturación, inventario en mangas y unidades | **Dashboard de conciliación** |
| `Datos` | Maestro de 98 productos: `CODIGO`, `DESCRIPCION`, `Bul/Caja`, `UND POR MANGA`, `MANGA` | **Catálogo de productos** |
| `Hoja7` | Inventario inicial al 27/01/2026: 14 productos y 1.571 mangas | Módulo **Inventario inicial** |

### Fórmulas verificadas contra el archivo

En `Datos` cada producto define:

- **`Bul/Caja`** = unidades por caja.
- **`UND POR MANGA`** = unidades por manga.
- **`MANGA`** = mangas por caja (normalmente `Bul/Caja ÷ UND POR MANGA`).

En las hojas de movimiento:

```text
ENTRADAS:     MANGAS = BUL/CJA × Datos!MANGA
DEVOLUCIONES: MANGAS = BUL/CJA × Datos!MANGA
FACTURACIÓN:  MANGAS = BUL/CJA   (la hoja ya registra mangas en esa columna)
```

En `RESUMEN`:

```text
INVENTARIO MANGAS    = INV. INICIAL + DESPACHADO − DEVOLUCIONES − FACTURACIÓN
INVENTARIO UNIDADES  = INVENTARIO MANGAS × UND POR MANGA
```

El sistema reproduce esa lógica y añade la **toma física** para cerrar la conciliación:

```text
Inv. inicial + Despachado − Devoluciones − Facturación − Inventario físico = Conciliación
```

- `Conciliación = 0` → SKU cuadrado.
- `Conciliación ≠ 0` → diferencia en mangas y unidades.
- Todas las columnas del dashboard y del Excel exportado se muestran en **mangas**, con equivalencia en unidades y cajas.

> **Validación:** al cargar los 3.017 despachos, 100 devoluciones, 488 líneas de facturación y 1.571 mangas iniciales del Excel, el sistema calcula **88.416 unidades** de inventario teórico y la toma de referencia cuadra en **0**.

---

## 2. Módulos del sistema

### Operación

| Módulo | Hoja del Excel | Regla |
| --- | --- | --- |
| **Resumen conciliado** | `RESUMEN` | Inicial + despachos − devoluciones − facturación − físico |
| **Inventario inicial** | `Hoja7` | Foto de apertura en mangas; la más reciente alimenta el resumen |
| **Despachos / Entradas** | `ENTRADAS` | Suma cajas/mangas al depósito PT-REGIONA |
| **Facturación Regional** | `FACTURACIÓN` | Resta mangas consumidas por Regional |
| **Devoluciones** | `DEVOLUCIONES` | Resta mangas que salen de Regional hacia Munchy |
| **Inventario físico** | Toma física | Foto real en PT-REGIONA para comparar contra el teórico |
| **Corte de Facturación** | — | Cruce opcional por O/C entre consumo y facturas de Munchy a Regional |

### Configuración

- **Productos:** código, descripción, unidades por caja, mangas por caja y unidades por manga.
- **Almacenes:** depósitos Munchy (`20-PT CCS`, `20-PT BTO`, `FACT-MORIT`, `GAL-MORIII`), depósito Regional (`PT-REGIONA`) y facturación Regional (`FACT-REGIO`).
- **Historial de cargas:** auditoría de cada Excel validado/confirmado.
- **Gestión de usuarios:** cuentas, roles y bloqueo.

### Cargas masivas

Cada módulo permite:

1. Descargar una plantilla `.xlsx` con catálogo y encabezados.
2. Subir **la plantilla** o **el libro completo** `Control de Inv Regional.xlsx`; el backend detecta la hoja correcta.
3. Previsualizar fila por fila con errores exactos.
4. Confirmar en una transacción: si una fila falla, no se importa ninguna.
5. Revisar el historial de cargas.

### Unidades

| Unidad | Conversión |
| --- | --- |
| `UND` | 1 unidad |
| `MANGA` | `unitsPerManga` unidades |
| `CJA` / `BUL` | `unitsPerBox` unidades (`mangasPerBox × unitsPerManga`) |

La facturación se registra en mangas; los despachos y devoluciones se registran en cajas (BUL/CJA), tal como en el Excel.

---

## 3. Puesta en marcha

Requisitos: **Node.js 20+** y **pnpm 10+**.

```bash
pnpm install
pnpm db:setup     # genera Prisma, crea SQLite y carga catálogo + Excel real
pnpm dev          # API en :4100 y frontend en :3000
```

Abre **http://localhost:3000**.

| Servicio | URL |
| --- | --- |
| Frontend | http://localhost:3000 |
| API | http://localhost:4100/api |
| Health | http://localhost:4100/api/health |
| Base local | `backend/prisma/dev.db` |

### Acceso inicial (webmaster)

| Dato | Valor |
| --- | --- |
| Usuario | `webmaster` |
| Contraseña | `Munchy2026*` |
| Pregunta 1 | ¿Nombre de tu primera mascota? → `munchy` |
| Pregunta 2 | ¿Ciudad donde naciste? → `regional` |

> Cambia la contraseña antes de usar datos reales. Puedes hacerlo desde **Recuperar** o definiendo `WEBMASTER_PASSWORD` antes del primer seed.

### Qué carga el seed

- Los **98 productos** del maestro `Datos`, con sus equivalencias de caja/manga/unidad.
- Los **7 almacenes** detectados en el Excel.
- El **inventario inicial** de `Hoja7` (14 productos, 1.571 mangas).
- Los **3.017 despachos**, **100 devoluciones** y **488 líneas de facturación** del Excel.
- Una **toma física de referencia** calculada con la propia fórmula del Excel, para que el dashboard arranque conciliado. Reemplázala cargando tu conteo real.

Para volver a una base limpia:

```bash
pnpm --filter ./backend exec prisma db push --force-reset --skip-generate
pnpm --filter ./backend db:seed
```

---

## 4. Arquitectura

Se conserva la estructura hexagonal + Clean del conciliador original:

```text
backend/src/
├── products/           catálogo y empaque (caja → manga → unidad)
├── warehouses/         almacenes Munchy / Regional
├── opening-stocks/     inventario inicial en mangas
├── entries/            despachos de Munchy a PT-REGIONA
├── invoices/           facturación/consumo en mangas
├── returns/            devoluciones de Regional a Munchy
├── stock-counts/       tomas físicas en PT-REGIONA
├── summary/            conciliación + exportación Excel
├── imports/            parser, plantillas, validación y auditoría
├── auth/               login, registro, recuperación y sesiones
├── users/              administración de cuentas
├── sessions/           sesiones httpOnly
└── shared/             errores, fechas, unidades, Prisma, filtros

frontend/
├── app/(app)/          resumen, inventario inicial, despachos, facturación,
│                       devoluciones, inventario físico, corte, catálogo, cargas
├── components/         shell, importador, UI, auth, PWA
├── lib/                API client, tipos, formato y conversiones
└── public/brand/       Munchy + Regional
```

- Los controladores solo traducen HTTP.
- Los casos de uso dependen de puertos; los adaptadores Prisma se inyectan en cada módulo.
- El dominio no conoce Nest, Prisma ni ExcelJS.
- Las cargas se validan antes de guardar y se confirman en una transacción.
- El export del resumen replica la hoja `RESUMEN` con diferencias en rojo.

### Endpoints principales

| Método | Ruta | Uso |
| --- | --- | --- |
| GET | `/api/summary?openingStockId=&stockCountId=&from=&to=` | Conciliación |
| GET | `/api/summary/export?…` | Excel del resumen |
| GET/POST/DELETE | `/api/opening-stocks` | Inventario inicial |
| GET/POST/DELETE | `/api/entries` | Despachos |
| GET/POST/DELETE | `/api/invoices` | Facturación Regional |
| GET/POST/DELETE | `/api/returns` | Devoluciones |
| GET/POST/DELETE | `/api/stock-counts` | Inventario físico |
| GET | `/api/imports/templates/:type` | Plantilla (`ENTRIES`, `INVOICES`, `RETURNS`, `STOCK_COUNTS`, `OPENING_STOCKS`, `SUPPLIER_INVOICES`) |
| POST | `/api/imports/:type/preview` | Validación multipart |
| POST | `/api/imports/:id/commit` | Confirmación transaccional |
| GET | `/api/products`, `/api/warehouses` | Catálogo |

---

## 5. Pruebas y verificación

```bash
pnpm test
pnpm --filter ./backend build
pnpm --filter ./frontend typecheck
pnpm --filter ./frontend build
```

Las 97 pruebas cubren conciliación, parser de las hojas de Regional, conversiones caja/manga/unidad, seguridad, roles, importaciones y corte de facturación.

---

## 6. Despliegue

El proyecto mantiene el esquema local SQLite y el esquema PostgreSQL para Render/Neon:

- `render.yaml` y `scripts/start-single.mjs` para un servicio único.
- `backend/prisma/postgres/migrations/` para producción.
- Variables `DATABASE_URL`, `DIRECT_URL` y `WEBMASTER_PASSWORD`.

> Si cambias el modelo, regenera el esquema PostgreSQL con `pnpm --filter ./backend schema:pg` y crea la migración correspondiente.

---

## 7. Decisiones y límites

- **Regla de Regional:** facturación se registra en mangas; despachos y devoluciones en cajas. Está verificado contra las fórmulas del Excel.
- **Inventario inicial:** se modela como una foto independiente (Hoja7); la toma más reciente es la que usa el resumen.
- **Toma física de referencia:** el seed crea una foto calculada para demostrar la conciliación en cero. No es un conteo real.
- **Productos duplicados del maestro:** el Excel repite 4 códigos con la misma descripción/empaque; el sistema los deduplica por código.
- **Fechas:** el Excel trae fechas como `27/07/026`; el parser las normaliza a `2026-07-27`.
- **Corte de facturación:** se conserva como módulo opcional por O/C; el Excel de Regional no trae O/C, así que el flujo principal es el inventario.
