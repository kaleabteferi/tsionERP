import { type ButtonHTMLAttributes, type ReactNode } from 'react';

type Variant = 'primary' | 'default' | 'danger' | 'ghost';
type Size = 'sm' | 'md';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  children: ReactNode;
}

const VARIANT_CLASSES: Record<Variant, string> = {
  primary: 'bg-brand-700 text-white hover:bg-brand-800 active:bg-brand-900 shadow-[inset_0_-1px_0_rgba(0,0,0,0.2)]',
  default: 'bg-bg-primary text-text-primary border border-border-secondary hover:border-border-primary hover:bg-bg-secondary',
  danger: 'bg-bg-primary text-danger-text border border-danger-border hover:bg-danger-bg',
  ghost: 'bg-transparent text-text-secondary hover:bg-bg-secondary hover:text-text-primary',
};

const SIZE_CLASSES: Record<Size, string> = {
  sm: 'h-8 px-3 text-[12.5px] rounded-[6px] gap-1.5',
  md: 'h-10 px-4 text-[13.5px] rounded-md gap-2',
};

export function Button({ variant = 'default', size = 'md', loading, disabled, className = '', children, ...rest }: ButtonProps) {
  return (
    <button
      className={`inline-flex items-center justify-center font-medium whitespace-nowrap transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`}
      disabled={disabled || loading}
      {...rest}
    >
      {loading && (
        <span className="h-3.5 w-3.5 rounded-full border-2 border-current border-t-transparent animate-spin" aria-hidden="true" />
      )}
      {children}
    </button>
  );
}
