/**
 * Genera el esquema Prisma para PostgreSQL a partir del esquema local SQLite.
 * Una sola fuente de verdad (schema.prisma) y un adaptador de despliegue.
 *
 * Uso: node scripts/make-postgres-schema.mjs
 * Salida: prisma/postgres/schema.prisma (ignorado por git)
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptDir = dirname(fileURLToPath(import.meta.url));
const backendDir = resolve(scriptDir, '..');
const sourcePath = resolve(backendDir, 'prisma', 'schema.prisma');
const targetDir = resolve(backendDir, 'prisma', 'postgres');
const targetPath = resolve(targetDir, 'schema.prisma');

let schema = readFileSync(sourcePath, 'utf8');

if (!/provider\s*=\s*"sqlite"/.test(schema)) {
  throw new Error('El esquema base debe usar provider "sqlite" para desarrollo local.');
}

schema = schema.replace(/provider\s*=\s*"sqlite"/, 'provider = "postgresql"');

if (!/directUrl\s*=\s*env\("DIRECT_URL"\)/.test(schema)) {
  schema = schema.replace(
    /(url\s*=\s*env\("DATABASE_URL"\))/,
    '$1\n  directUrl = env("DIRECT_URL")',
  );
}

mkdirSync(targetDir, { recursive: true });
writeFileSync(
  targetPath,
  `// ARCHIVO GENERADO POR scripts/make-postgres-schema.mjs. NO EDITAR A MANO.\n` +
    `// Esquema de producción: PostgreSQL (Neon).\n\n${schema}`,
  'utf8',
);

console.log(`Esquema PostgreSQL generado en ${targetPath}`);
