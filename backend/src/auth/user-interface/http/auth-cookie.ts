import type { CookieOptions, Request } from 'express';

export const SESSION_COOKIE = 'sci_session';
const SESSION_DAYS = Math.max(1, Number(process.env.SESSION_TTL_DAYS ?? 7));

export function sessionCookieOptions(): CookieOptions {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: SESSION_DAYS * 24 * 60 * 60 * 1000,
  };
}

export function clearedSessionCookieOptions(): CookieOptions {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
  };
}

function parseCookies(header: string | undefined): Record<string, string> {
  if (!header) return {};
  return header.split(';').reduce<Record<string, string>>((accumulator, part) => {
    const separator = part.indexOf('=');
    if (separator < 0) return accumulator;
    const key = part.slice(0, separator).trim();
    const value = part.slice(separator + 1).trim();
    if (key) {
      try {
        accumulator[key] = decodeURIComponent(value);
      } catch {
        accumulator[key] = value;
      }
    }
    return accumulator;
  }, {});
}

/** Acepta cookie httpOnly (navegador) o Bearer (clientes API). */
export function readSessionToken(request: Request): string | null {
  const cookies = parseCookies(request.headers.cookie);
  if (cookies[SESSION_COOKIE]) return cookies[SESSION_COOKIE];

  const authorization = request.headers.authorization;
  if (authorization?.toLowerCase().startsWith('bearer ')) {
    return authorization.slice(7).trim() || null;
  }
  return null;
}
