import { readFileSync } from 'node:fs';
import { PrismaClient } from '@prisma/client';
import {
  BASE_PRODUCTS,
  BASE_WAREHOUSES,
  ensureBaseCatalog,
  ensureWebmaster,
} from '../src/catalog/base-data';

try {
  process.loadEnvFile();
} catch {
  // .env es opcional si la variable ya viene del entorno
}

interface SeedProduct {
  code: string;
  description: string;
  unitsPerBox: number;
  mangasPerBox: number;
  unitsPerManga: number;
}

interface SeedMovement {
  date: string;
  code: string;
  mangas: number;
  boxes?: number;
  source?: string | null;
  target?: string | null;
  route?: string | null;
  doc?: string | null;
  trf?: string | null;
  driver?: string | null;
  reason?: string | null;
}

interface SeedData {
  products: SeedProduct[];
  warehouses: { code: string; name: string; kind: string }[];
  opening: { date: string; label: string; lines: { code: string; mangas: number }[] };
  entries: SeedMovement[];
  returns: SeedMovement[];
  invoices: SeedMovement[];
}

const seedData = JSON.parse(
  readFileSync(new URL('./regional-seed.json', import.meta.url), 'utf8'),
) as SeedData;

const prisma = new PrismaClient();
const catalogOnly = process.argv.includes('--catalog-only');
const toDate = (value: string) => new Date(`${value}T00:00:00.000Z`);

async function main() {
  const webmasterCreated = await ensureWebmaster(prisma);
  if (webmasterCreated) {
    console.log(
      'Usuario webmaster creado. Cambia la contraseña y las respuestas de seguridad antes de usar datos reales.',
    );
  }

  await ensureBaseCatalog(prisma);

  const existingEntries = await prisma.entry.count();
  if (catalogOnly || existingEntries > 0) {
    console.log(
      catalogOnly
        ? 'Catálogo aplicado. Movimientos de ejemplo omitidos (--catalog-only).'
        : 'Los movimientos ya existen. Seed de catálogo aplicado sin duplicar datos.',
    );
    return;
  }

  const products = await prisma.product.findMany();
  const productByCode = new Map(products.map((product) => [product.code, product]));
  const warehouses = await prisma.warehouse.findMany();
  const warehouseByCode = new Map(warehouses.map((warehouse) => [warehouse.code, warehouse]));
  const productFor = (code: string) => {
    const product = productByCode.get(code);
    if (!product) throw new Error(`Producto ${code} no encontrado en el catálogo.`);
    return product;
  };
  const warehouseId = (code: string | null | undefined) =>
    code ? (warehouseByCode.get(code)?.id ?? null) : null;

  // Inventario inicial (Hoja7 del Excel).
  const openingLines = seedData.opening.lines.map((line) => {
    const product = productFor(line.code);
    const quantity = line.mangas * product.unitsPerManga;
    return {
      productId: product.id,
      quantity,
      mangas: line.mangas,
      unit: 'MANGA',
      rawQuantity: line.mangas,
    };
  });
  await prisma.openingStock.create({
    data: {
      date: toDate(seedData.opening.date),
      label: seedData.opening.label,
      source: 'EXCEL',
      notes: 'Inventario inicial tomado de la hoja Hoja7 del Excel Control de Inv Regional.',
      lines: { createMany: { data: openingLines } },
    },
  });

  // Despachos de Munchy hacia PT-REGIONA.
  await prisma.entry.createMany({
    data: seedData.entries.map((row) => {
      const product = productFor(row.code);
      return {
        date: toDate(row.date),
        productId: product.id,
        quantity: row.mangas * product.unitsPerManga,
        mangas: row.mangas,
        unit: 'CJA',
        rawQuantity: row.boxes ?? row.mangas,
        sourceWarehouseId: warehouseId(row.source),
        targetWarehouseId: warehouseId(row.target),
        route: row.route ?? null,
        docNumber: row.doc ?? null,
        transferNumber: row.trf ?? null,
        driver: row.driver ?? null,
      };
    }),
  });

  // Facturación / consumo de Regional (cantidad en mangas).
  await prisma.invoiceLine.createMany({
    data: seedData.invoices.map((row) => {
      const product = productFor(row.code);
      return {
        date: toDate(row.date),
        productId: product.id,
        unit: 'MANGA',
        quantity: row.mangas,
        totalUnits: row.mangas * product.unitsPerManga,
        client: row.target ?? 'FACT-REGIO',
        docNumber: row.doc ?? null,
        transferNumber: row.trf ?? null,
        warehouseId: warehouseId(row.source),
        status: 'Contabilizado',
      };
    }),
  });

  // Devoluciones de Regional hacia Munchy.
  await prisma.returnLine.createMany({
    data: seedData.returns.map((row) => {
      const product = productFor(row.code);
      return {
        date: toDate(row.date),
        productId: product.id,
        quantity: row.mangas * product.unitsPerManga,
        mangas: row.mangas,
        unit: 'CJA',
        rawQuantity: row.boxes ?? row.mangas,
        sourceWarehouseId: warehouseId(row.source),
        targetWarehouseId: warehouseId(row.target),
        route: row.route ?? null,
        docNumber: row.doc ?? null,
        transferNumber: row.trf ?? null,
        driver: row.driver ?? null,
        reason: row.reason ?? null,
      };
    }),
  });

  // Toma física de referencia: reproduce el inventario teórico del Excel para
  // que el resumen arranque conciliado. Una carga real reemplaza esta foto.
  const [entryTotals, invoiceTotals, returnTotals] = await Promise.all([
    prisma.entry.groupBy({ by: ['productId'], _sum: { quantity: true } }),
    prisma.invoiceLine.groupBy({ by: ['productId'], _sum: { totalUnits: true } }),
    prisma.returnLine.groupBy({ by: ['productId'], _sum: { quantity: true } }),
  ]);
  const entryBy = new Map(entryTotals.map((row) => [row.productId, row._sum.quantity ?? 0]));
  const invoiceBy = new Map(invoiceTotals.map((row) => [row.productId, row._sum.totalUnits ?? 0]));
  const returnBy = new Map(returnTotals.map((row) => [row.productId, row._sum.quantity ?? 0]));
  const openingBy = new Map(openingLines.map((line) => [line.productId, line.quantity]));
  const warehouseRegional = warehouseByCode.get('PT-REGIONA');
  if (!warehouseRegional) {
    throw new Error('No existe el almacén PT-REGIONA en el catálogo.');
  }

  const stockLines = products.map((product) => {
    const quantity = Math.max(
      0,
      (openingBy.get(product.id) ?? 0) +
        (entryBy.get(product.id) ?? 0) -
        (returnBy.get(product.id) ?? 0) -
        (invoiceBy.get(product.id) ?? 0),
    );
    return {
      productId: product.id,
      warehouseId: warehouseRegional.id,
      quantity,
      mangas: Math.round(quantity / Math.max(1, product.unitsPerManga)),
      unit: 'MANGA',
      rawQuantity: Math.round(quantity / Math.max(1, product.unitsPerManga)),
    };
  });

  await prisma.stockCount.create({
    data: {
      date: new Date('2026-11-30T00:00:00.000Z'),
      label: 'Toma física de referencia (calculada del Excel)',
      source: 'SEED',
      notes:
        'Foto de referencia generada con la fórmula del Excel: inicial + despachos − devoluciones − facturación. Reemplázala con tu conteo real.',
      lines: { createMany: { data: stockLines } },
    },
  });

  console.log(
    `Seed completado: ${BASE_PRODUCTS.length} productos, ${BASE_WAREHOUSES.length} almacenes, ` +
      `${seedData.opening.lines.length} líneas de inventario inicial, ` +
      `${seedData.entries.length} despachos, ${seedData.returns.length} devoluciones y ` +
      `${seedData.invoices.length} líneas de facturación.`,
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
