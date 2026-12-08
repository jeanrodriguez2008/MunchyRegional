import { describe, expect, it } from 'vitest';
import {
  hashPassword,
  hashSecurityAnswer,
  normalizeAnswer,
  verifyPassword,
  verifySecurityAnswer,
} from './password';
import { createSessionToken, hashSessionToken } from './session-token';

describe('seguridad de autenticación', () => {
  it('hashea y verifica contraseñas sin guardar el texto plano', async () => {
    const hash = await hashPassword('Munchy2026*');
    expect(hash).not.toContain('Munchy2026*');
    expect(hash.startsWith('scrypt$')).toBe(true);
    expect(await verifyPassword('Munchy2026*', hash)).toBe(true);
    expect(await verifyPassword('otra-clave', hash)).toBe(false);
  });

  it('normaliza respuestas sin importar tildes, mayúsculas ni espacios', async () => {
    expect(normalizeAnswer('  Carácas  ')).toBe('caracas');
    const hash = await hashSecurityAnswer('Carácas');
    expect(await verifySecurityAnswer('caracas', hash)).toBe(true);
    expect(await verifySecurityAnswer('CARACAS', hash)).toBe(true);
    expect(await verifySecurityAnswer('Caracas ', hash)).toBe(true);
    expect(await verifySecurityAnswer('valencia', hash)).toBe(false);
  });

  it('genera tokens opacos y guarda solo su hash', () => {
    const token = createSessionToken();
    expect(token.length).toBeGreaterThan(20);
    expect(token).not.toBe(createSessionToken());
    expect(hashSessionToken(token)).toHaveLength(64);
    expect(hashSessionToken(token)).toBe(hashSessionToken(token));
  });
});
