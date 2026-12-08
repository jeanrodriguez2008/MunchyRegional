import { api } from '@/lib/api';
import type { AuthUser, SecurityQuestion } from '@/lib/auth-types';

export interface LoginInput {
  username: string;
  password: string;
}

export interface RegisterInput {
  username: string;
  fullName: string;
  email?: string;
  password: string;
  securityQuestion1Id: string;
  securityAnswer1: string;
  securityQuestion2Id: string;
  securityAnswer2: string;
}

export interface ResetPasswordInput {
  username: string;
  securityAnswer1: string;
  securityAnswer2: string;
  newPassword: string;
}

export interface RecoveryQuestions {
  username: string;
  questions: SecurityQuestion[];
}

export const authApi = {
  me: () => api.get<AuthUser>('/auth/me'),
  login: (values: LoginInput) =>
    api.post<{ user: AuthUser }>('/auth/login', values),
  register: (values: RegisterInput) =>
    api.post<{ user: AuthUser }>('/auth/register', values),
  logout: () => api.post<{ loggedOut: boolean }>('/auth/logout'),
  securityQuestions: () =>
    api.get<SecurityQuestion[]>('/auth/security-questions'),
  recoveryQuestions: (username: string) =>
    api.post<RecoveryQuestions>('/auth/recovery/questions', { username }),
  resetPassword: (values: ResetPasswordInput) =>
    api.post<{ reset: boolean }>('/auth/recovery/reset', values),
};
