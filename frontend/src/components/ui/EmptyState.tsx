import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { Inbox } from 'lucide-react';

export function EmptyState({
  icon: Icon = Inbox,
  title,
  description,
  action,
}: {
  icon?: LucideIcon;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-12 px-4 rounded-lg border border-dashed border-border-secondary bg-bg-primary/60">
      <Icon size={22} strokeWidth={1.6} className="text-brand-400 mb-3" />
      <div className="text-[14px] font-medium text-text-primary">{title}</div>
      {description && <div className="text-[12.5px] text-text-secondary mt-1 max-w-sm">{description}</div>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
