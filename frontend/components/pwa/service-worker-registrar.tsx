'use client';

import { RefreshCw } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';

/**
 * Registra el service worker que permite instalar la app y muestra la pantalla
 * "sin conexión". Solo se activa en producción: en desarrollo los archivos
 * cambian todo el tiempo y la caché estorba.
 *
 * Cuando se publica una versión nueva no se recarga la página de golpe (podría
 * perder una captura en curso): se muestra un aviso y el usuario decide cuándo
 * aplicar la actualización.
 */
export function ServiceWorkerRegistrar() {
  const [updateReady, setUpdateReady] = useState(false);
  const registrationRef = useRef<ServiceWorkerRegistration | null>(null);
  const reloadingRef = useRef(false);

  useEffect(() => {
    if (process.env.NODE_ENV !== 'production') return;
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;

    const container = navigator.serviceWorker;
    let controlled = Boolean(container.controller);
    let lastUpdateCheck = 0;

    function showUpdate() {
      setUpdateReady(true);
    }

    function watchInstalling(worker: ServiceWorker | null) {
      if (!worker) return;
      worker.addEventListener('statechange', () => {
        // 'installed' con un controlador previo = hay versión nueva lista.
        if (worker.state === 'installed' && container.controller) showUpdate();
      });
    }

    function checkForUpdate(force = false) {
      const registration = registrationRef.current;
      if (!registration) return;
      const now = Date.now();
      if (!force && now - lastUpdateCheck < 60_000) return;
      lastUpdateCheck = now;
      void registration.update().catch(() => {
        // Sin conexión o servidor dormido: se reintenta en la próxima visita.
      });
    }

    async function register() {
      try {
        const registration = await container.register('/sw.js', {
          scope: '/',
          updateViaCache: 'none',
        });
        registrationRef.current = registration;

        // Si ya había una versión esperando, solo avisamos: no interrumpimos.
        if (registration.waiting && container.controller) showUpdate();

        registration.addEventListener('updatefound', () => {
          watchInstalling(registration.installing);
        });
        watchInstalling(registration.installing);

        checkForUpdate(true);
      } catch (error) {
        console.warn('[pwa] No se pudo registrar el service worker.', error);
      }
    }

    function onControllerChange() {
      // La primera vez que el SW toma el control no hay nada que actualizar.
      if (!controlled) {
        controlled = true;
        return;
      }
      // Si el usuario ya pidió actualizar, recargamos para usar el código nuevo.
      // Si no, dejamos el aviso para no interrumpir una captura en curso.
      if (reloadingRef.current) {
        window.location.reload();
      } else {
        showUpdate();
      }
    }

    function onVisibilityChange() {
      // Al volver a la app se busca una versión nueva (con límite de 1 minuto).
      if (document.visibilityState === 'visible') checkForUpdate();
    }

    container.addEventListener('controllerchange', onControllerChange);
    document.addEventListener('visibilitychange', onVisibilityChange);

    if (document.readyState === 'complete') {
      void register();
    } else {
      window.addEventListener('load', register, { once: true });
    }

    return () => {
      container.removeEventListener('controllerchange', onControllerChange);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('load', register);
    };
  }, []);

  function applyUpdate() {
    reloadingRef.current = true;
    const waiting = registrationRef.current?.waiting;
    if (waiting) {
      waiting.postMessage({ type: 'SKIP_WAITING' });
      // Respaldo: si el navegador no dispara controllerchange, recargamos.
      window.setTimeout(() => window.location.reload(), 1500);
    } else {
      window.location.reload();
    }
  }

  if (!updateReady) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-4 z-50 flex w-[calc(100%-2rem)] max-w-sm flex-col gap-3 rounded-xl border border-brand-100 bg-white p-4 shadow-lg sm:flex-row sm:items-center"
    >
      <div className="flex-1">
        <p className="text-sm font-semibold text-neutral-800">Nueva versión disponible</p>
        <p className="mt-0.5 text-xs leading-relaxed text-neutral-500">
          Actualiza para usar los últimos cambios. Si estás capturando datos, puedes
          hacerlo al terminar.
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <Button size="sm" variant="ghost" onClick={() => setUpdateReady(false)}>
          Después
        </Button>
        <Button size="sm" variant="brand" onClick={applyUpdate}>
          <RefreshCw className="h-3.5 w-3.5" /> Actualizar
        </Button>
      </div>
    </div>
  );
}
