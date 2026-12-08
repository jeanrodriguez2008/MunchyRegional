import type { PrismaClient } from '@prisma/client';
import { hashPassword, hashSecurityAnswer } from '../auth/domain/password';
import {
  WEBMASTER_SECURITY_ANSWERS,
  securityQuestionById,
} from '../auth/domain/security-questions';
import { REGIONAL_PRODUCTS, REGIONAL_WAREHOUSES } from './regional-catalog';

/**
 * Catálogo base de MunchyRegional. Se aplica con upsert en cada arranque,
 * así que es seguro ejecutarlo varias veces.
 */
export const BASE_PRODUCTS = REGIONAL_PRODUCTS;
export const BASE_WAREHOUSES = REGIONAL_WAREHOUSES;

/**
 * Crea el usuario webmaster si la base todavía no lo tiene.
 * Devuelve true solo cuando lo creó en esta ejecución.
 */
export async function ensureWebmaster(prisma: PrismaClient): Promise<boolean> {
  const username = 'webmaster';
  await prisma.user.updateMany({
    where: { role: 'WEBMASTER' },
    data: { role: 'ADMIN' },
  });
  const existing = await prisma.user.findUnique({ where: { username } });
  if (existing) return false;

  const question1 = securityQuestionById(WEBMASTER_SECURITY_ANSWERS.question1Id);
  const question2 = securityQuestionById(WEBMASTER_SECURITY_ANSWERS.question2Id);
  if (!question1 || !question2) {
    throw new Error('Las preguntas de seguridad del webmaster no son válidas.');
  }

  const password = process.env.WEBMASTER_PASSWORD ?? 'Munchy2026*';
  const answer1 = process.env.WEBMASTER_ANSWER_1 ?? WEBMASTER_SECURITY_ANSWERS.answer1;
  const answer2 = process.env.WEBMASTER_ANSWER_2 ?? WEBMASTER_SECURITY_ANSWERS.answer2;

  await prisma.user.create({
    data: {
      username,
      fullName: 'Webmaster',
      email: null,
      passwordHash: await hashPassword(password),
      role: 'ADMIN',
      status: 'ACTIVE',
      securityQuestion1Id: question1.id,
      securityAnswer1Hash: await hashSecurityAnswer(answer1),
      securityQuestion2Id: question2.id,
      securityAnswer2Hash: await hashSecurityAnswer(answer2),
    },
  });
  return true;
}

/** Aplica el catálogo de productos y almacenes sin tocar movimientos. */
export async function ensureBaseCatalog(prisma: PrismaClient): Promise<void> {
  for (const product of BASE_PRODUCTS) {
    await prisma.product.upsert({
      where: { code: product.code },
      update: {
        description: product.description,
        unitsPerBox: product.unitsPerBox,
        mangasPerBox: product.mangasPerBox,
        unitsPerManga: product.unitsPerManga,
        displayUnit: product.displayUnit,
      },
      create: product,
    });
  }

  for (const warehouse of BASE_WAREHOUSES) {
    await prisma.warehouse.upsert({
      where: { code: warehouse.code },
      update: { name: warehouse.name, kind: warehouse.kind },
      create: warehouse,
    });
  }
}

/**
 * Deja la base lista para usarse: webmaster + catálogo base.
 * Se ejecuta al arrancar el API porque en Render free no hay shell ni
 * deploy hooks fiables.
 */
export async function ensureBaseData(prisma: PrismaClient) {
  const webmasterCreated = await ensureWebmaster(prisma);
  await ensureBaseCatalog(prisma);

  return {
    webmasterCreated,
    products: BASE_PRODUCTS.length,
    warehouses: BASE_WAREHOUSES.length,
  };
}
