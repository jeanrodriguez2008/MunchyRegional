'use client';

import { AlertTriangle, ShieldCheck, type LucideIcon } from 'lucide-react';
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';

export type ConfirmTone = 'primary' | 'warning' | 'danger';

export interface ConfirmOptions {
  title: string;
  message: ReactNode;
  detail?: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: ConfirmTone;
  icon?: LucideIcon;
}

interface ConfirmContextValue {
  confirm: (options: ConfirmOptions) => Promise<boolean>;
}

const ConfirmContext = createContext<ConfirmContextValue | null>(null);

const TONES: Record<
  ConfirmTone,
  { icon: string; button: 'primary' | 'danger'; fallbackIcon: LucideIcon }
> = {
  primary: {
    icon: 'bg-brand-50 text-brand-700 ring-brand-100',
    button: 'primary',
    fallbackIcon: ShieldCheck,
  },
  warning: {
    icon: 'bg-amber-50 text-amber-600 ring-amber-100',
    button: 'primary',
    fallbackIcon: AlertTriangle,
  },
  danger: {
    icon: 'bg-accent-50 text-accent-600 ring-accent-100',
    button: 'danger',
    fallbackIcon: AlertTriangle,
  },
};

/**
 * Diálogo de confirmación global, con el estilo visual del sistema.
 * Reemplaza los window.confirm nativos del navegador.
 */
export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [options, setOptions] = useState<ConfirmOptions | null>(null);
  const resolver = useRef<((value: boolean) => void) | null>(null);

  const confirm = useCallback((next: ConfirmOptions) => {
    // Si había otra confirmación pendiente, se cancela para no dejar
    // promesas colgadas ni dos diálogos superpuestos.
    resolver.current?.(false);
    setOptions(next);

    return new Promise<boolean>((resolve) => {
      resolver.current = resolve;
    });
  }, []);

  const finish = useCallback((value: boolean) => {
    resolver.current?.(value);
    resolver.current = null;
    setOptions(null);
  }, []);

  const tone = options?.tone ?? 'primary';
  const styles = TONES[tone];
  const Icon = options?.icon ?? styles.fallbackIcon;
  const value = useMemo(() => ({ confirm }), [confirm]);

  return (
    <ConfirmContext.Provider value={value}>
      {children}
      <Dialog
        open={Boolean(options)}
        onClose={() => finish(false)}
        title={options?.title ?? ''}
        size="sm"
        footer={
          options ? (
            <>
              <Button variant="secondary" onClick={() => finish(false)} autoFocus>
                {options.cancelLabel ?? 'Cancelar'}
              </Button>
              <Button variant={styles.button} onClick={() => finish(true)}>
                {options.confirmLabel ?? 'Confirmar'}
              </Button>
            </>
          ) : null
        }
      >
        {options ? (
          <div className="flex items-start gap-3.5">
            <span
              className={cn(
                'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ring-1 ring-inset',
                styles.icon,
              )}
            >
              <Icon className="h-5 w-5" />
            </span>
            <div className="min-w-0 space-y-2">
              <div className="text-sm font-medium leading-relaxed text-neutral-700">
                {options.message}
              </div>
              {options.detail ? (
                <div className="text-xs leading-relaxed text-neutral-500">
                  {options.detail}
                </div>
              ) : null}
            </div>
          </div>
        ) : null}
      </Dialog>
    </ConfirmContext.Provider>
  );
}

export function useConfirm() {
  const context = useContext(ConfirmContext);
  if (!context) {
    throw new Error('useConfirm debe usarse dentro de ConfirmProvider.');
  }
  return context.confirm;
}
