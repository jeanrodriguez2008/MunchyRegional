'use client';

import { useCallback, useEffect, useState } from 'react';

/** Evento no estándar que solo emiten Chrome y Edge. */
interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
  prompt: () => Promise<void>;
}

export type InstallOutcome = 'accepted' | 'dismissed' | 'unavailable';

function isStandalone() {
  if (typeof window === 'undefined') return false;
  const displayMode = window.matchMedia('(display-mode: standalone)').matches;
  const iosStandalone = (window.navigator as Navigator & { standalone?: boolean }).standalone;
  return displayMode || iosStandalone === true;
}

/**
 * Detecta si la app ya está instalada y, si el navegador lo permite, expone el
 * aviso nativo de instalación. Cuando el navegador no lo permite (Firefox,
 * Safari o políticas corporativas) se muestran instrucciones manuales.
 */
export function useInstallApp() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    setInstalled(isStandalone());

    function handlePrompt(event: Event) {
      event.preventDefault();
      setDeferredPrompt(event as BeforeInstallPromptEvent);
    }

    function handleInstalled() {
      setInstalled(true);
      setDeferredPrompt(null);
    }

    window.addEventListener('beforeinstallprompt', handlePrompt);
    window.addEventListener('appinstalled', handleInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handlePrompt);
      window.removeEventListener('appinstalled', handleInstalled);
    };
  }, []);

  const promptInstall = useCallback(async (): Promise<InstallOutcome> => {
    const prompt = deferredPrompt;
    if (!prompt) return 'unavailable';

    try {
      await prompt.prompt();
      const choice = await prompt.userChoice;
      return choice.outcome;
    } finally {
      setDeferredPrompt(null);
    }
  }, [deferredPrompt]);

  return { installed, canPrompt: Boolean(deferredPrompt), promptInstall };
}
