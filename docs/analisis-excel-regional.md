# Análisis de `Control de Inv Regional.xlsx`

## Hojas y volumen

| Hoja | Filas con datos | Columnas relevantes |
| --- | ---: | --- |
| `ENTRADAS PT-REGIONA` | 3.017 | `FECHA`, `CODIGO`, `BUL/CJA`, `ALMACEN DE SALIDA`, `ALMACEN DESTINO`, `RUTA`, `N° DOC`, `N° TRF`, `CHOFER` |
| `DEVOLUCIONES PT-REGIONA ` | 100 | igual que entradas + `MOTIVO DEV` |
| `FACTURACIÓN` | 488 | `FECHA`, `CODIGO`, `BUL/CJA`, `ALMACEN DE SALIDA`, `ALMACEN DESTINO`, `N° DOC`, `N° TRF` |
| `RESUMEN` | 98 SKU | `INV. INICIAL`, `DESPACHADO`, `DEVOLUCIONES`, `FACTURACIÓN`, `INVENTARIO MANGAS`, `INVENTARIO UNIDADES` |
| `Datos` | 98 productos | `CODIGO`, `DESCRIPCION`, `Bul/Caja`, `UND POR MANGA`, `MANGA` |
| `Hoja7` | 14 productos | inventario inicial al 27/01/2026 |

## Fórmulas

```text
ENTRADAS.K     = BUL/CJA × Datos.MANGA
DEVOLUCIONES.L = BUL/CJA × Datos.MANGA
FACTURACIÓN.I  = BUL/CJA

RESUMEN.G = C + D − E − F
RESUMEN.H = Datos.UND POR MANGA × RESUMEN.G
```

Donde:

- `Datos.MANGA` = mangas por caja.
- `Datos.UND POR MANGA` = unidades por manga.
- `Datos.Bul/Caja` = unidades por caja.

## Totales del archivo

| Concepto | Mangas |
| --- | ---: |
| Inventario inicial | 1.571 |
| Despachado | 102.009 |
| Devoluciones | 1.723 |
| Facturación | 91.461 |
| Inventario teórico | 10.396 |

El inventario teórico equivale a **88.416 unidades**.

## Calidad de datos encontrada

- **4 códigos duplicados** en `Datos` con la misma descripción y empaque: `440115106`, `440115105`, `490119013`, `470113005`. El sistema deduplica por código.
- **2 despachos con cantidad 0** (filas 1067 y una más). Se omiten porque no alteran la conciliación.
- **Fechas con año incompleto** (`27/07/026`). El parser las normaliza a `2026-07-27`.
- **Alias de almacén** en las hojas: `20-PTBTO`, `20-PT-CCS`, `GAL-MORII`. El sistema los mapea a `20-PT BTO`, `20-PT CCS` y `GAL-MORIII`.
- **Hoja7 incluye notas al pie** (`INVENTARIO INICIAL`, `MARTES 27/01/2026`). El importador las descarta.
- **La columna "BUL/CJA" de FACTURACIÓN ya está en mangas**, aunque su encabezado diga cajas. Se verificó contra el resumen: si se multiplicara por mangas/caja, el inventario sería negativo.

## Cómo lo implementa MunchyRegional

1. Catálogo con caja → manga → unidad.
2. Despachos y devoluciones en cajas; facturación en mangas.
3. Inventario inicial como foto independiente.
4. Toma física en PT-REGIONA.
5. Conciliación: inicial + despachos − devoluciones − facturación − físico.
6. Exportación `.xlsx` con las columnas del `RESUMEN`.
