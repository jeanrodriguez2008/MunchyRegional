'use client';

import {
  ArrowLeftRight,
  Boxes,
  ClipboardList,
  FileSpreadsheet,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  ReceiptText,
  Scale,
  Store,
  UploadCloud,
  Users,
  X,
} from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import { useAuth } from '@/components/auth/auth-provider';
import { InstallAppButton } from '@/components/pwa/install-app-button';
import { SiteFooter } from '@/components/site-footer';
import { Badge } from '@/components/ui/badge';
import { normalizeRole } from '@/lib/roles';
import { cn } from '@/lib/utils';

interface NavItem {
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
}

const navigation: { section: string; adminOnly?: boolean; items: NavItem[] }[] = [
  {
    section: 'Operación',
    items: [
      { href: '/', label: 'Resumen conciliado', icon: LayoutDashboard },
      { href: '/inventario-inicial', label: 'Inventario inicial', icon: Scale },
      { href: '/entradas', label: 'Despachos / Entradas', icon: Package },
      { href: '/salidas', label: 'Facturación Regional', icon: ReceiptText },
      { href: '/devoluciones', label: 'Devoluciones', icon: ArrowLeftRight },
      { href: '/inventario', label: 'Inventario físico', icon: Boxes },
      { href: '/corte-facturacion', label: 'Corte de Facturación', icon: FileSpreadsheet },
    ],
  },
  {
    section: 'Configuración',
    adminOnly: true,
    items: [
      { href: '/productos', label: 'Productos', icon: ClipboardList },
      { href: '/almacenes', label: 'Almacenes', icon: Store },
      { href: '/cargas', label: 'Historial de cargas', icon: UploadCloud },
      { href: '/usuarios', label: 'Gestión de usuarios', icon: Users },
    ],
  },
];

/** Rutas de Configuración: solo el rol ADMIN puede abrirlas. */
const ADMIN_PATHS = ['/productos', '/almacenes', '/cargas', '/usuarios'];

const titles: Record<string, { title: string; hint: string }> = {
  '/': { title: 'Resumen conciliado', hint: 'Inventario en consignación Munchy ↔ Regional' },
  '/inventario-inicial': { title: 'Inventario inicial', hint: 'Foto de apertura en mangas (Hoja7)' },
  '/entradas': { title: 'Despachos / Entradas', hint: 'Cajas despachadas de Munchy a PT-REGIONA' },
  '/salidas': { title: 'Facturación Regional', hint: 'Mangas consumidas/facturadas por Regional' },
  '/corte-facturacion': {
    title: 'Corte de Facturación',
    hint: 'Consignación: Munchy factura a Regional lo consumido',
  },
  '/devoluciones': { title: 'Devoluciones', hint: 'Retornos de Regional hacia Munchy' },
  '/inventario': { title: 'Inventario físico', hint: 'Toma física en PT-REGIONA' },
  '/productos': { title: 'Productos', hint: 'Catálogo, cajas, mangas y unidades' },
  '/almacenes': { title: 'Almacenes', hint: 'Depósitos Munchy y consignación Regional' },
  '/cargas': { title: 'Historial de cargas', hint: 'Auditoría de archivos importados' },
  '/usuarios': { title: 'Gestión de usuarios', hint: 'Cuentas registradas y accesos' },
};

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const current = titles[pathname] ?? { title: 'Conciliador', hint: '' };
  const role = normalizeRole(user?.role);
  const roleLabel =
    role === 'ADMIN' ? 'Administrador' : role === 'REGIONAL' ? 'Regional' : 'Usuario';
  const roleBadgeVariant =
    role === 'ADMIN' ? 'brand' : role === 'REGIONAL' ? 'info' : 'neutral';
  const initials = (user?.fullName ?? user?.username ?? '?')
    .split(' ')
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('');

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  // USER y REGIONAL solo pueden operar: si abren una ruta de Configuración por URL
  // (marcador, enlace guardado), se les devuelve al resumen.
  useEffect(() => {
    if (!user || role === 'ADMIN') return;
    const onAdminPath = ADMIN_PATHS.some(
      (path) => pathname === path || pathname.startsWith(`${path}/`),
    );
    if (onAdminPath) router.replace('/');
  }, [pathname, user, role, router]);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await logout();
      toast.success('Sesión cerrada.');
      router.replace('/login');
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <div className="min-h-screen">
      {mobileOpen ? (
        <button
          aria-label="Cerrar menú"
          className="fixed inset-0 z-30 bg-neutral-950/40 backdrop-blur-sm lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      ) : null}

      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-40 flex w-[268px] flex-col border-r border-neutral-200/80 bg-white text-neutral-600 shadow-[4px_0_24px_rgba(16,24,40,0.04)] transition-transform duration-200 lg:translate-x-0',
          mobileOpen ? 'translate-x-0' : '-translate-x-full',
        )}
      >
        <div className="flex items-center justify-between px-5 pb-4 pt-5">
          <Link href="/" className="flex items-center gap-3">
            <Image
              src="/brand/regional.png"
              alt="MunchyRegional · Conciliador de Inventario"
              width={80}
              height={80}
              priority
              className="h-10 w-10 rounded-xl shadow-md shadow-brand-900/15"
            />
            <span>
              <span className="block text-[13px] font-extrabold leading-tight text-ink-900">
                MunchyRegional
              </span>
              <span className="block text-[11px] font-medium text-neutral-500">
                Conciliador de inventario
              </span>
            </span>
          </Link>
          <button
            onClick={() => setMobileOpen(false)}
            className="rounded-lg p-1.5 text-neutral-400 hover:bg-brand-50 hover:text-brand-800 lg:hidden"
            aria-label="Cerrar menú"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mx-5 mb-4 rounded-xl border border-brand-100 bg-brand-50/70 px-3 py-2">
          <p className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-[0.14em] text-brand-700">
            <span className="h-1.5 w-1.5 rounded-full bg-accent-600" />
            Munchy + Regional
          </p>
          <p className="mt-0.5 text-[11px] font-medium text-neutral-500">
            Inventario a consignación
          </p>
        </div>

        <nav className="flex-1 space-y-5 overflow-y-auto px-3 pb-4">
          {navigation
            .filter((group) => !group.adminOnly || role === 'ADMIN')
            .map((group) => {
              const items = group.items;
              return (
              <div key={group.section}>
                <p className="mb-1.5 px-2 text-[10px] font-extrabold uppercase tracking-[0.16em] text-neutral-400">
                  {group.section}
                </p>
                <div className="space-y-0.5">
                  {items.map((item) => {
                    const active =
                      item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
                    const Icon = item.icon;
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        className={cn(
                          'group flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] transition-colors',
                          active
                            ? 'bg-brand-50 font-bold text-brand-800 shadow-[inset_3px_0_0_0_var(--color-accent-600)]'
                            : 'font-medium text-neutral-600 hover:bg-neutral-50 hover:text-brand-800',
                        )}
                      >
                        <Icon
                          className={cn(
                            'h-4 w-4 shrink-0',
                            active
                              ? 'text-brand-700'
                              : 'text-neutral-400 group-hover:text-brand-600',
                          )}
                        />
                        {item.label}
                      </Link>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </nav>

        <div className="mx-3 mb-3 rounded-xl border border-brand-100 bg-brand-50/50 p-3">
          <p className="text-[10px] font-extrabold uppercase tracking-wide text-brand-700">
            Regla de conciliación
          </p>
          <p className="mt-1.5 text-[11px] leading-relaxed text-neutral-500">
            Inicial + Despachos − Devoluciones − Facturación − Físico ={' '}
            <span className="font-bold text-brand-900">Diferencia</span>
          </p>
        </div>

        <div className="flex items-center gap-2 border-t border-neutral-200/80 px-5 py-3 text-[10px] font-medium text-neutral-400">
          <FileSpreadsheet className="h-3.5 w-3.5" />
          MunchyRegional · v1.0
        </div>
      </aside>

      <div className="lg:pl-[268px]">
        <header className="sticky top-0 z-20 border-b border-brand-950/30 bg-brand-800 text-white shadow-sm shadow-brand-950/20">
          <div className="mx-auto flex h-[82px] max-w-[1440px] items-center justify-between gap-3 px-4 sm:px-6">
            <div className="flex min-w-0 items-center gap-3">
              <button
                onClick={() => setMobileOpen(true)}
                className="rounded-lg border border-white/20 bg-white/10 p-2 text-white transition hover:bg-white/15 lg:hidden"
                aria-label="Abrir menú"
              >
                <Menu className="h-4 w-4" />
              </button>

              <Link
                href="/"
                className="shrink-0 rounded-lg bg-white px-2 py-1 shadow-sm"
                aria-label="Ir al resumen"
              >
                <Image
                  src="/brand/munchy-regional.png"
                  alt="Munchy + Regional · Conciliador de Inventario"
                  width={1200}
                  height={380}
                  priority
                  className="h-auto w-[180px] sm:w-[230px]"
                />
              </Link>

              <div className="hidden h-10 w-px bg-white/20 md:block" />
              <div className="hidden min-w-0 md:block">
                <p className="truncate text-sm font-bold text-white">
                  {current.title}
                </p>
                <p className="truncate text-[11px] font-medium text-brand-100/80">
                  {current.hint}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <InstallAppButton />
              <span className="hidden items-center gap-1 rounded-full border border-emerald-300/30 bg-emerald-400/15 px-2.5 py-1 text-[10px] font-semibold text-emerald-100 xl:inline-flex">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-300" />
                Base de datos conectada
              </span>
              <div className="hidden items-center gap-2 rounded-lg border border-white/15 bg-white/10 px-2.5 py-1.5 backdrop-blur-sm sm:flex">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white text-[10px] font-extrabold text-brand-800">
                  {initials}
                </span>
                <div className="max-w-[150px]">
                  <p className="truncate text-[11px] font-bold text-white">
                    {user?.fullName}
                  </p>
                  <p className="text-[10px] font-medium text-brand-100/80">
                    {roleLabel}
                  </p>
                </div>
                <Badge
                  variant={roleBadgeVariant}
                  className="bg-white text-brand-800 ring-white/40"
                >
                  {role === 'ADMIN' ? 'Admin' : roleLabel}
                </Badge>
              </div>
              <button
                onClick={() => void handleLogout()}
                disabled={loggingOut}
                className="rounded-lg border border-white/15 bg-white/10 p-2 text-white shadow-sm transition hover:border-accent-500 hover:bg-accent-600"
                aria-label="Cerrar sesión"
                title="Cerrar sesión"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 lg:py-8">
          {children}
          <div className="mt-12 border-t border-neutral-200 pt-4">
            <SiteFooter />
          </div>
        </main>
      </div>
    </div>
  );
}
