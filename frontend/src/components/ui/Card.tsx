import type { HTMLAttributes, ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';

export function Card({ children, className = '', ...rest }: HTMLAttributes<HTMLDivElement> & { children: ReactNode }) {
  return (
    <div className={`bg-bg-primary border border-border-tertiary rounded-lg shadow-sm p-3.5 ${className}`} {...rest}>
      {children}
    </div>
  );
}

const TONE_ICON_CLASSES = {
  neutral: 'bg-bg-tertiary text-text-secondary',
  success: 'bg-success-bg text-success-text',
  warning: 'bg-warning-bg text-warning-text',
  danger: 'bg-danger-bg text-danger-text',
  info: 'bg-info-bg text-info-text',
};

const TONE_VALUE_CLASSES = {
  neutral: 'text-text-primary',
  success: 'text-success-text',
  warning: 'text-warning-text',
  danger: 'text-danger-text',
  info: 'text-info-text',
};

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
  tone?: 'neutral' | 'success' | 'warning' | 'danger' | 'info';
  icon?: LucideIcon;
}) {
  return (
    <div className="bg-bg-primary border border-border-tertiary rounded-lg shadow-sm p-3.5">
      <div className="flex items-start justify-between mb-2">
        <div className="text-[11px] text-text-secondary font-medium">{label}</div>
        {Icon && (
          <div className={`h-7 w-7 rounded-md flex items-center justify-center shrink-0 ${TONE_ICON_CLASSES[tone]}`}>
            <Icon size={14} strokeWidth={2} />
          </div>
        )}
      </div>
      <div className={`text-2xl font-semibold tabular-nums tracking-tight ${TONE_VALUE_CLASSES[tone]}`}>{value}</div>
      {sub && <div className="text-[11px] text-text-tertiary mt-1">{sub}</div>}
    </div>
  );
}
