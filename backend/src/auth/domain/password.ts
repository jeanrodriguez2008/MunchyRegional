import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const scryptAsync = promisify(scrypt);
const KEY_LENGTH = 64;

async function derive(secret: string, salt: string): Promise<Buffer> {
  return (await scryptAsync(secret.normalize('NFKC'), salt, KEY_LENGTH)) as Buffer;
}

/** Hash de contraseña y respuestas de seguridad con scrypt + salt aleatorio. */
export async function hashSecret(secret: string): Promise<string> {
  const salt = randomBytes(16).toString('hex');
  const derived = await derive(secret, salt);
  return `scrypt$${salt}$${derived.toString('hex')}`;
}

export async function verifySecret(secret: string, stored: string): Promise<boolean> {
  const [scheme, salt, hash] = stored.split('$');
  if (scheme !== 'scrypt' || !salt || !hash) return false;
  const expected = Buffer.from(hash, 'hex');
  const candidate = await derive(secret, salt);
  if (expected.length !== candidate.length) return false;
  return timingSafeEqual(expected, candidate);
}

export function normalizeAnswer(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export function hashPassword(password: string): Promise<string> {
  return hashSecret(password);
}

export function verifyPassword(password: string, stored: string): Promise<boolean> {
  return verifySecret(password, stored);
}

export function hashSecurityAnswer(answer: string): Promise<string> {
  return hashSecret(normalizeAnswer(answer));
}

export function verifySecurityAnswer(
  answer: string,
  stored: string,
): Promise<boolean> {
  return verifySecret(normalizeAnswer(answer), stored);
}
