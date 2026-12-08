'use client';

import { Download, Loader2 } from 'lucide-react';
import Image from 'next/image';
import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { useInstallApp } from './use-install-app';

/**
 * Botón para instalar la aplicación en el escritorio.
 *
 * Si el navegador ofrece la instalación nativa (Chrome/Edge) se abre ese aviso.
 * Si no (Firefox, Safari, equipos con políticas), se explican los pasos.
 */
export function InstallAppButton({ variant = 'header' }: { variant?: 'header' | 'inline' }) {
  const { installed, canPrompt, promptInstall } = useInstallApp();
  const [open, setOpen] = useState(false);
  const [installing, setInstalling] = useState(false);

  if (installed) return null;

  async function handleClick() {
    if (!canPrompt) {
      setOpen(true);
      return;
    }

    setInstalling(true);
    try {
      const outcome = await promptInstall();
      if (outcome === 'accepted') {
        toast.success('Aplicación instalada. Búscala en tu escritorio o menú Inicio.');
      }
    } finally {
      setInstalling(false);
    }
  }

  return (
    <>
      {variant === 'header' ? (
        <button
          type="button"
          onClick={() => void handleClick()}
          disabled={installing}
          className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 bg-white px-2.5 py-2 text-[11px] font-medium text-neutral-600 shadow-sm transition hover:bg-neutral-50 hover:text-neutral-900 disabled:opacity-70"
          title="Instalar la aplicación en este equipo"
        >
          {installing ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Download className="h-3.5 w-3.5" />
          )}
          <span className="hidden xl:inline">Instalar app</span>
        </button>
      ) : (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => void handleClick()}
          disabled={installing}
          className="text-neutral-500"
        >
          {installing ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Download className="h-3.5 w-3.5" />
          )}
          Instalar en el escritorio
        </Button>
      )}

      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title="Instalar la aplicación"
        description="Queda como un acceso directo más: se abre en su propia ventana, sin barra del navegador."
        size="sm"
        footer={
          <Button variant="secondary" onClick={() => setOpen(false)}>
            Entendido
          </Button>
        }
      >
        <div className="flex items-center gap-3 rounded-xl border border-neutral-200 bg-neutral-50/70 p-3">
          <Image
            src="/icons/icon-192.png"
            alt="Ícono del conciliador"
            width={48}
            height={48}
            className="h-12 w-12 rounded-xl shadow-sm"
          />
          <div className="min-w-0">
            <p className="text-sm font-semibold text-neutral-900">MunchyRegional</p>
            <p className="text-[11px] text-neutral-500">de Inventario · Munchy + Regional</p>
          </div>
        </div>

        <div className="mt-5 space-y-4 text-[13px] leading-relaxed text-neutral-600">
          <div>
            <p className="mb-1.5 font-semibold text-neutral-800">Chrome o Edge en Windows</p>
            <ol className="list-decimal space-y-1 pl-5">
              <li>Pulsa el ícono de instalar en la barra de direcciones.</li>
              <li>
                Si no aparece, abre el menú <span className="font-medium">⋮</span> y elige{' '}
                <span className="font-medium">Instalar MunchyRegional…</span>
              </li>
              <li>Confirma: el ícono queda en el escritorio y en el menú Inicio.</li>
            </ol>
          </div>

          <div>
            <p className="mb-1.5 font-semibold text-neutral-800">Safari en Mac</p>
            <p>
              Menú <span className="font-medium">Archivo → Añadir al Dock</span>. En iPhone o
              iPad: <span className="font-medium">Compartir → Añadir a inicio</span>.
            </p>
          </div>

          <p className={cn('rounded-lg bg-amber-50 px-3 py-2 text-[11.5px] text-amber-900')}>
            Si el navegador no ofrece la instalación, puede ser por una ventana de incógnito o
            por una política del equipo. Abre la aplicación en Chrome o Edge en una ventana
            normal e inténtalo de nuevo.
          </p>
        </div>
      </Dialog>
    </>
  );
}
