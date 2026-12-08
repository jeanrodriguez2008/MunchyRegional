'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { authApi, type LoginInput, type RegisterInput } from '@/lib/auth-api';
import type { AuthUser } from '@/lib/auth-types';

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  login: (values: LoginInput) => Promise<AuthUser>;
  register: (values: RegisterInput) => Promise<AuthUser>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const me = await authApi.me();
      setUser(me);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();

    const unauthorized = () => {
      setUser(null);
      queryClient.clear();
    };
    // Si un administrador cambia el rol mientras la sesión está abierta,
    // refrescamos al volver a la pestaña para que el menú y los botones usen
    // el rol vigente (por ejemplo, USER promovido a REGIONAL).
    const refreshOnReturn = () => {
      if (document.visibilityState === 'visible') void refresh();
    };

    window.addEventListener('auth:unauthorized', unauthorized);
    window.addEventListener('focus', refreshOnReturn);
    document.addEventListener('visibilitychange', refreshOnReturn);
    return () => {
      window.removeEventListener('auth:unauthorized', unauthorized);
      window.removeEventListener('focus', refreshOnReturn);
      document.removeEventListener('visibilitychange', refreshOnReturn);
    };
  }, [refresh, queryClient]);

  const login = useCallback(
    async (values: LoginInput) => {
      const result = await authApi.login(values);
      queryClient.clear();
      setUser(result.user);
      return result.user;
    },
    [queryClient],
  );

  const register = useCallback(
    async (values: RegisterInput) => {
      const result = await authApi.register(values);
      queryClient.clear();
      setUser(result.user);
      return result.user;
    },
    [queryClient],
  );

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } finally {
      setUser(null);
      queryClient.clear();
    }
  }, [queryClient]);

  const value = useMemo(
    () => ({ user, loading, login, register, logout, refresh }),
    [user, loading, login, register, logout, refresh],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth debe usarse dentro de AuthProvider');
  }
  return context;
}
