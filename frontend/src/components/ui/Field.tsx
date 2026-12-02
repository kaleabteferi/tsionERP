import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react';

const fieldBase =
  'h-10 px-3 rounded-md border border-border-secondary bg-bg-primary text-[13.5px] text-text-primary placeholder:text-text-tertiary transition-colors hover:border-border-primary focus:outline-none focus:border-brand-500 focus:ring-[3px] focus:ring-brand-100 disabled:opacity-60 disabled:bg-bg-secondary';

// An explicit width (w-auto, w-28, …) passed by the caller replaces the
// default full width instead of fighting it in the cascade.
function cls(extra = '', more = '') {
  const width = /(^|\s)w-/.test(extra) ? '' : 'w-full';
  return `${width} ${fieldBase} ${more} ${extra}`.trim();
}

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={cls(props.className)} />;
}

export function Select(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={cls(props.className, 'pr-8')} />;
}

export function Textarea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={cls(props.className, 'h-auto py-2 leading-relaxed')} />;
}

export function FormField({ label, required, error, hint, children }: { label: string; required?: boolean; error?: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block mb-3.5">
      <span className="block text-[12.5px] font-medium text-text-primary mb-1.5">
        {label}
        {required && <span className="text-danger-text"> *</span>}
      </span>
      {children}
      {hint && !error && <span className="block text-[11.5px] text-text-tertiary mt-1">{hint}</span>}
      {error && <span className="block text-[11.5px] text-danger-text mt-1">{error}</span>}
    </label>
  );
}
