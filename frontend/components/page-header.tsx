import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

export function PageHeader({
  eyebrow,
  title,
  description,
  icon: Icon,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  icon?: LucideIcon;
  actions?: ReactNode;
}) {
  return (
    <div className="relative mb-6 overflow-hidden rounded-2xl border border-brand-100 bg-gradient-to-br from-brand-50/80 via-white to-white px-5 py-5 shadow-[0_1px_2px_rgba(16,24,40,0.03)] sm:px-6">
      <span className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-accent-600 via-brand-600 to-brand-400" />
      <span className="pointer-events-none absolute -right-16 -top-24 h-52 w-52 rounded-full bg-brand-100/60 blur-2xl" />

      <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3.5">
          {Icon ? (
            <div className="mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-700 text-white shadow-lg shadow-brand-700/25">
              <Icon className="h-5 w-5" />
            </div>
          ) : null}
          <div>
            {eyebrow ? (
              <p className="text-[10.5px] font-extrabold uppercase tracking-[0.2em] text-accent-600">
                {eyebrow}
              </p>
            ) : null}
            <h1 className="text-[26px] font-extrabold leading-tight tracking-tight text-ink-900">
              {title}
            </h1>
            {description ? (
              <p className="mt-1 max-w-2xl text-[13px] font-medium leading-relaxed text-neutral-500">
                {description}
              </p>
            ) : null}
          </div>
        </div>
        {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
      </div>
    </div>
  );
}
