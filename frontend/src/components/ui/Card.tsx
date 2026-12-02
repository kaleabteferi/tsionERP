import type { HTMLAttributes, ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';

export function Card({ children, className = '', ...rest }: HTMLAttributes<HTMLDivElement> & { children: ReactNode }) {
  return (
    <div className={`bg-bg-primary border border-border-tertiary rounded-lg p-4 ${className}`} {...rest}>
      {children}
    </div>
  );
}

type Tone = 'neutral' | 'success' | 'warning' | 'danger' | 'info';

const TONE_VALUE_CLASSES: Record<Tone, string> = {
  neutral: 'text-text-primary',
  success: 'text-success-text',
  warning: 'text-warning-text',
  danger: 'text-danger-text',
  info: 'text-info-text',
};

// A figure with its label. Tone colours the number only; the card stays
// quiet so a row of metrics reads as one band rather than four boxes.
export function MetricCard({
  label,
  value,
  sub,
  tone = 'neutral',
  icon: Icon,
}: {
  label: string;
  value: ReactNode;
  sub?: ReactNode;
  tone?: Tone;
  icon?: LucideIcon;
}) {
  return (
    <div className="bg-bg-primary border border-border-tertiary rounded-lg px-4 py-3.5">
      <div className="flex items-center gap-1.5 text-[12px] text-text-secondary">
        {Icon && <Icon size={13} strokeWidth={2} className="text-text-tertiary" />}
        {label}
      </div>
      <div className={`mt-1.5 text-[24px] leading-none font-semibold tracking-[-0.02em] ${TONE_VALUE_CLASSES[tone]}`}>{value}</div>
      {sub && <div className="text-[12px] text-text-tertiary mt-1.5">{sub}</div>}
    </div>
  );
}

// Section heading used above tables and panels.
export function SectionHeader({ title, sub, action }: { title: string; sub?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex items-end justify-between gap-3 mb-2.5">
      <div className="min-w-0">
        <h2 className="text-[14.5px] font-semibold text-text-primary tracking-[-0.01em]">{title}</h2>
        {sub && <div className="text-[12px] text-text-tertiary mt-0.5">{sub}</div>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
