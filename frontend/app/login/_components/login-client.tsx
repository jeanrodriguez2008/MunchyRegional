'use client';

import {
  ArrowLeftRight,
  Boxes,
  Loader2,
  LockKeyhole,
  ShieldCheck,
  Users,
} from 'lucide-react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useAuth } from '@/components/auth/auth-provider';
import { InstallAppButton } from '@/components/pwa/install-app-button';
import { SiteFooter } from '@/components/site-footer';
import { cn } from '@/lib/utils';
import { LoginForm } from './login-form';
import { RecoveryForm } from './recovery-form';
import { RegisterForm } from './register-form';

type Mode = 'login' | 'register' | 'recovery';

const TABS: { id: Mode; label: string }[] = [
  { id: 'login', label: 'Ingresar' },
  { id: 'register', label: 'Registrarse' },
  { id: 'recovery', label: 'Recuperar' },
];

const HEADINGS: Record<Mode, { title: string; subtitle: string }> = {
  login: {
    title: 'Bienvenido de nuevo',
    subtitle: 'Ingresa con tu usuario para continuar con la conciliación.',
  },
  register: {
    title: 'Crea tu cuenta',
    subtitle: 'Registra tus datos y dos preguntas de seguridad.',
  },
  recovery: {
    title: 'Recupera tu acceso',
    subtitle: 'Responde tus preguntas de seguridad y define una nueva contraseña.',
  },
};

export function LoginClient() {
  const router = useRouter();
  const { user, loading } = useAuth();
  const [mode, setMode] = useState<Mode>('login');

  useEffect(() => {
    if (!loading && user) {
      router.replace('/');
    }
  }, [loading, user, router]);

  if (loading || user) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-5 bg-[#f8f5f2] px-6">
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
        <Loader2 className="h-4 w-4 animate-spin text-brand-600" />
      </div>
    );
  }

  const heading = HEADINGS[mode];

  return (
    <div className="min-h-screen bg-[#f8f5f2] lg:grid lg:grid-cols-[1.05fr_1fr]">
      <aside className="relative hidden overflow-hidden bg-gradient-to-br from-brand-700 via-brand-800 to-brand-950 p-12 lg:flex lg:flex-col lg:justify-between">
        <div className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-white/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-32 -left-16 h-96 w-96 rounded-full bg-accent-500/20 blur-3xl" />
        <div className="pointer-events-none absolute -right-16 top-1/3 h-72 w-72 rounded-full border border-white/10" />

        <div className="relative">
          <div className="inline-block rounded-2xl bg-white p-6 shadow-2xl">
            <Image
              src="/brand/munchy-regional.png"
              alt="Munchy + Regional · Conciliador de Inventario"
              width={1200}
              height={380}
              priority
              className="h-auto w-[380px]"
            />
          </div>

          <div className="mt-10 max-w-md">
            <p className="flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.22em] text-brand-100">
              <span className="h-1.5 w-1.5 rounded-full bg-accent-500" />
              MunchyRegional
            </p>
            <h1 className="mt-3 text-4xl font-extrabold leading-[1.15] tracking-tight text-white">
              Todo el inventario, conciliado en un solo lugar.
            </h1>
            <p className="mt-4 text-sm font-medium leading-relaxed text-brand-100/80">
              Inventario inicial, despachos, devoluciones, facturación y tomas físicas con validación previa y trazabilidad de cada carga.
            </p>
          </div>

          <div className="mt-8 space-y-3">
            {[
              { icon: ShieldCheck, text: 'Acceso por usuario con sesión segura' },
              { icon: LockKeyhole, text: 'Recuperación con preguntas de seguridad' },
              { icon: Users, text: 'Gestión de cuentas exclusiva de administradores' },
              { icon: Boxes, text: 'Conciliación con diferencia por SKU' },
              { icon: ArrowLeftRight, text: 'Cargas masivas y auditoría de archivos' },
            ].map((item) => (
              <div key={item.text} className="flex items-center gap-2.5">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/10 text-brand-100 ring-1 ring-white/10">
                  <item.icon className="h-3.5 w-3.5" />
                </span>
                <span className="text-[12px] font-medium text-brand-50/90">{item.text}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="relative flex items-center justify-between border-t border-white/15 pt-5 text-[10px] font-medium text-brand-100/70">
          <span>Munchy + Regional · Inventario en consignación</span>
          <span>Consignación</span>
        </div>
      </aside>

      <main className="flex min-h-screen flex-col justify-center px-5 py-8 sm:px-10">
        <div className="mx-auto w-full max-w-md">
          <div className="mb-6 flex justify-center lg:hidden">
            <Image
              src="/brand/munchy-regional.png"
              alt="Munchy + Regional · Conciliador de Inventario"
              width={1200}
              height={380}
              priority
              className="h-auto w-[250px]"
            />
          </div>

          <div className="rounded-2xl border border-neutral-200/80 bg-white p-6 shadow-[0_12px_40px_rgba(16,32,74,0.08)] sm:p-7">
            <div className="mb-5">
              <h2 className="text-2xl font-extrabold tracking-tight text-ink-900">
                {heading.title}
              </h2>
              <p className="mt-1 text-xs font-medium leading-relaxed text-neutral-500">
                {heading.subtitle}
              </p>
            </div>

            <div className="mb-6 grid grid-cols-3 gap-1 rounded-xl bg-brand-50/70 p-1">
              {TABS.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setMode(tab.id)}
                  className={cn(
                    'rounded-lg px-2 py-2 text-[11px] font-bold transition',
                    mode === tab.id
                      ? 'bg-white text-brand-800 shadow-sm'
                      : 'text-neutral-500 hover:text-brand-800',
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {mode === 'login' ? (
              <LoginForm onRecovery={() => setMode('recovery')} />
            ) : null}
            {mode === 'register' ? (
              <RegisterForm onLogin={() => setMode('login')} />
            ) : null}
            {mode === 'recovery' ? (
              <RecoveryForm onLogin={() => setMode('login')} />
            ) : null}
          </div>

          <p className="mt-5 text-center text-[10px] leading-relaxed text-neutral-400">
            Acceso exclusivo para personal autorizado. Las sesiones se cierran
            automáticamente después de 7 días.
          </p>

          <div className="mt-2 flex justify-center">
            <InstallAppButton variant="inline" />
          </div>

          <div className="mt-4 border-t border-neutral-200 pt-2">
            <SiteFooter />
          </div>
        </div>
      </main>
    </div>
  );
}
