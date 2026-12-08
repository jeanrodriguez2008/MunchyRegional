'use client';

import Image from 'next/image';

/** Portafolio del autor: al hacer click se abre en una pestaña nueva. */
export const PORTFOLIO_URL = 'https://jeanrodriguez.onrender.com';

/**
 * Pie de página con el logo JR y el eslogan "Soluciones de Automatización a la
 * Medida". Aparece en todas las pantallas de la aplicación y en el login; al
 * hacer click lleva al sitio https://jeanrodriguez.onrender.com.
 */
export function SiteFooter({ className = '' }: { className?: string }) {
  return (
    <div className={`flex justify-center ${className}`}>
      <a
        href={PORTFOLIO_URL}
        target="_blank"
        rel="noopener noreferrer"
        title="Visita jeanrodriguez.onrender.com"
        className="group flex flex-col items-center gap-2 rounded-xl px-4 py-3 text-center transition-colors hover:bg-white"
      >
        <Image
          src="/brand/logoJR.png"
          alt="JR · Soluciones de Automatización a la Medida"
          width={486}
          height={514}
          className="h-[88px] w-auto drop-shadow-sm transition-transform duration-200 group-hover:-translate-y-0.5"
        />
        <span className="text-[11px] font-medium tracking-wide text-neutral-500 transition-colors group-hover:text-brand-700">
          Soluciones de Automatización a la Medida
        </span>
      </a>
    </div>
  );
}
