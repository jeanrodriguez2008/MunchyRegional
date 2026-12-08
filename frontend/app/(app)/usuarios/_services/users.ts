import { api } from '@/lib/api';
import type { AuthUser } from '@/lib/auth-types';

export function listUsers() {
  return api.get<AuthUser[]>('/users');
}

export function setUserStatus(id: string, status: 'ACTIVE' | 'BLOCKED') {
  return api.patch<AuthUser>(`/users/${id}/status`, { status });
}

export function setUserRole(id: string, role: AuthUser['role']) {
  return api.patch<AuthUser>(`/users/${id}/role`, { role });
}

export function deleteUser(id: string) {
  return api.delete<{ deleted: boolean }>(`/users/${id}`);
}
