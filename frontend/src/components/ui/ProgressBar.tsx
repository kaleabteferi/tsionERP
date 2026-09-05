export function ProgressBar({ pct, tone = 'neutral' }: { pct: number; tone?: 'neutral' | 'success' | 'warning' | 'danger' }) {
  const barColor = {
    neutral: 'bg-brand-600',
    success: 'bg-success-text',
    warning: 'bg-warning-text',
    danger: 'bg-danger-text',
  }[tone];
  const clamped = Math.max(0, Math.min(100, pct));

  return (
    <div className="h-1.5 w-full rounded-full bg-bg-tertiary overflow-hidden" role="progressbar" aria-valuenow={clamped} aria-valuemin={0} aria-valuemax={100}>
      <div className={`h-full rounded-full ${barColor}`} style={{ width: `${clamped}%` }} />
    </div>
  );
}
