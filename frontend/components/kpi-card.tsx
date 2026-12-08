import { ChevronRight, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

const tones = {
  neutral: 'bg-neutral-100 text-neutral-600',
  brand: 'bg-brand-50 text-brand-700',
  accent: 'bg-accent-50 text-accent-600',
  success: 'bg-emerald-50 text-emerald-600',
  danger: 'bg-accent-50 text-accent-700',
  info: 'bg-brand-50 text-brand-700',
  violet: 'bg-indigo-50 text-indigo-600',
};

export function KpiCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = 'neutral',
  accent,
  onClick,
  actionLabel,
}: {
  label: string;
  value: string;
  hint?: string;
  icon?: LucideIcon;
  tone?: keyof typeof tones;
  accent?: boolean;
  onClick?: () => void;
  actionLabel?: string;
}) {
  return (
    <div
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onClick={onClick}
      onKeyDown={
        onClick
          ? (event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                onClick();
              }
            }
          : undefined
      }
      className={cn(
        'relative overflow-hidden rounded-2xl border border-neutral-200/70 bg-white p-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)]',
        accent && 'border-brand-200 bg-gradient-to-br from-white to-brand-50/70',
        onClick &&
          'cursor-pointer transition hover:border-brand-300 hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-400/60',
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <p className="text-[11px] font-bold uppercase tracking-wide text-neutral-500">
          {label}
        </p>
        {Icon ? (
          <span className={cn('flex h-8 w-8 items-center justify-center rounded-xl', tones[tone])}>
            <Icon className="h-4 w-4" />
          </span>
        ) : null}
      </div>
      <p className="mt-2 text-2xl font-extrabold tracking-tight text-ink-900">{value}</p>
      {hint ? <p className="mt-1 text-[11px] leading-relaxed text-neutral-400">{hint}</p> : null}
      {onClick && actionLabel ? (
        <p className="mt-2 flex items-center gap-0.5 text-[11px] font-bold text-brand-700">
          {actionLabel}
          <ChevronRight className="h-3 w-3" />
        </p>
      ) : null}
    </div>
  );
}
