'use client';

import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';
import { useAuth } from './auth-provider';

export function AuthGate({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !user) {
      router.replace('/login');
    }
  }, [loading, user, router]);

  if (loading || !user) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-6 bg-[#f8f5f2] px-6">
        <div className="rounded-2xl border border-neutral-200 bg-white px-8 py-6 shadow-sm">
          <Image
            src="/brand/munchy-regional.png"
            alt="Munchy + Regional · Conciliador de Inventario"
            width={1200}
            height={380}
            priority
            className="h-auto w-[220px]"
          />
        </div>
        <div className="flex items-center gap-2 text-xs font-medium text-neutral-500">
          <span className="h-2 w-2 animate-pulse rounded-full bg-brand-600" />
          Verificando sesión…
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
