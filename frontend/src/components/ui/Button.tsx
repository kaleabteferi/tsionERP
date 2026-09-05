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
  primary: 'bg-gradient-to-b from-brand-600 to-brand-700 text-white border border-brand-800 hover:from-brand-500 hover:to-brand-600 shadow-md',
  default: 'bg-bg-primary text-text-primary border border-border-secondary hover:bg-bg-secondary shadow-sm',
  danger: 'bg-danger-bg text-danger-text border border-danger-border hover:brightness-95',
  ghost: 'bg-transparent text-text-secondary border border-transparent hover:bg-bg-secondary',
};

const SIZE_CLASSES: Record<Size, string> = {
  sm: 'h-8 px-2.5 text-xs rounded-md gap-1.5',
  md: 'h-10 px-3.5 text-[13px] rounded-lg gap-2',
};

export function Button({ variant = 'default', size = 'md', loading, disabled, className = '', children, ...rest }: ButtonProps) {
  return (
    <button
      className={`inline-flex items-center justify-center font-semibold whitespace-nowrap transition-all disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 active:scale-[0.98] ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`}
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
