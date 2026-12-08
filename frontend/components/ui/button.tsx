import type { ButtonHTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'brand';
type Size = 'sm' | 'md' | 'icon';

const variants: Record<Variant, string> = {
  primary:
    'bg-brand-700 text-white hover:bg-brand-800 shadow-sm shadow-brand-900/15 disabled:bg-neutral-300 disabled:text-neutral-500',
  secondary:
    'bg-white text-brand-800 border border-brand-100 hover:bg-brand-50 hover:border-brand-200 shadow-sm',
  ghost: 'bg-transparent text-neutral-600 hover:bg-brand-50 hover:text-brand-800',
  danger: 'bg-accent-600 text-white hover:bg-accent-700 shadow-sm',
  brand:
    'bg-brand-700 text-white hover:bg-brand-800 shadow-sm shadow-brand-900/15 font-semibold',
};

const sizes: Record<Size, string> = {
  sm: 'h-8 px-3 text-xs gap-1.5',
  md: 'h-10 px-4 text-sm gap-2',
  icon: 'h-8 w-8 p-0',
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
}

export function Button({
  className,
  variant = 'primary',
  size = 'md',
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        'inline-flex items-center justify-center rounded-lg font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-70',
        variants[variant],
        sizes[size],
        className,
      )}
      {...props}
    />
  );
}
