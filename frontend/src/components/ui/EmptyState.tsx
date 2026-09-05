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
    <div className="flex flex-col items-center justify-center text-center py-12 px-4">
      <div className="h-11 w-11 rounded-full bg-bg-secondary text-text-tertiary flex items-center justify-center mb-3">
        <Icon size={20} strokeWidth={1.75} />
      </div>
      <div className="text-sm font-medium text-text-primary">{title}</div>
      {description && <div className="text-xs text-text-secondary mt-1 max-w-sm">{description}</div>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
