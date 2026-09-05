import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react';

const fieldClasses =
  'w-full h-9 px-2.5 rounded-md border border-border-secondary bg-bg-primary text-[13px] text-text-primary placeholder:text-text-tertiary focus:outline-none focus:ring-2 focus:ring-brand-400 focus:border-brand-500 disabled:opacity-50 disabled:bg-bg-secondary';

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`${fieldClasses} ${props.className ?? ''}`} />;
}

export function Select(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={`${fieldClasses} ${props.className ?? ''}`} />;
}

export function Textarea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={`${fieldClasses} h-auto py-2 ${props.className ?? ''}`} />;
}

export function FormField({ label, required, error, children }: { label: string; required?: boolean; error?: string; children: ReactNode }) {
  return (
    <label className="block mb-3">
      <span className="block text-[12px] font-medium text-text-secondary mb-1">
        {label}
        {required && <span className="text-danger-text"> *</span>}
      </span>
      {children}
      {error && <span className="block text-[11px] text-danger-text mt-1">{error}</span>}
    </label>
  );
}
