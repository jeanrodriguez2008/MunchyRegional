import type { AuthUser } from '@/lib/auth-types';

/**
 * Normaliza el rol que viene del API. Así una sesión antigua con "REGIONAL" o
 * " REGIONAL " conserva los mismos permisos que "REGIONAL" en toda la interfaz.
 */
export function normalizeRole(role: string | null | undefined): AuthUser['role'] | '' {
  const value = (role ?? '').trim().toUpperCase();
  if (value === 'ADMIN' || value === 'USER' || value === 'REGIONAL') return value;
  return '';
}

/** ADMIN y REGIONAL pueden crear, importar y eliminar facturas del corte. */
export function canManageBilling(user: Pick<AuthUser, 'role'> | null | undefined) {
  const role = normalizeRole(user?.role);
  return role === 'ADMIN' || role === 'REGIONAL';
}
