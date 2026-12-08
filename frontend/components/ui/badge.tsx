import type { HTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

type Variant = 'success' | 'danger' | 'warning' | 'neutral' | 'info' | 'brand';

const variants: Record<Variant, string> = {
  success: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  danger: 'bg-accent-50 text-accent-700 ring-accent-200',
  warning: 'bg-amber-50 text-amber-800 ring-amber-200',
  neutral: 'bg-neutral-100 text-neutral-600 ring-neutral-200',
  info: 'bg-brand-50 text-brand-700 ring-brand-200',
  brand: 'bg-brand-50 text-brand-700 ring-brand-200',
};

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: Variant;
}

export function Badge({ className, variant = 'neutral', ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset',
        variants[variant],
        className,
      )}
      {...props}
    />
  );
}
