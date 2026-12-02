export function ProgressBar({ pct, tone = 'neutral' }: { pct: number; tone?: 'neutral' | 'success' | 'warning' | 'danger' }) {
  const barColor = {
    neutral: 'bg-brand-500',
    success: 'bg-success-text',
    warning: 'bg-grain-500',
    danger: 'bg-danger-text',
  }[tone];
  const clamped = Math.max(0, Math.min(100, pct));

  return (
    <div className="h-1.5 w-full rounded-full bg-bg-tertiary overflow-hidden" role="progressbar" aria-valuenow={Math.round(clamped)} aria-valuemin={0} aria-valuemax={100}>
      <div className={`h-full rounded-full ${barColor} transition-[width] duration-500`} style={{ width: `${clamped}%` }} />
    </div>
  );
}
