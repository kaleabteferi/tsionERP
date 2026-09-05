import type { ReactNode, ThHTMLAttributes, TdHTMLAttributes } from 'react';

export function Table({ children }: { children: ReactNode }) {
  return (
    // min-w-full (not w-full) lets the table grow past the container's
    // width when content needs it, so overflow-x-auto actually scrolls
    // instead of squeezing every cell's text into a fixed-width column.
    <div className="overflow-x-auto rounded-lg border border-border-tertiary bg-bg-primary shadow-sm">
      <table className="min-w-full text-[12px] border-collapse">{children}</table>
    </div>
  );
}

export function Thead({ children }: { children: ReactNode }) {
  return <thead className="sticky top-0 bg-bg-primary">{children}</thead>;
}

export function Th({ align = 'left', className = '', children, ...rest }: ThHTMLAttributes<HTMLTableCellElement> & { align?: 'left' | 'right' | 'center' }) {
  return (
    <th
      className={`px-2.5 py-2 text-[10px] font-medium uppercase tracking-wide text-text-secondary border-b border-border-tertiary whitespace-nowrap text-${align} ${className}`}
      {...rest}
    >
      {children}
    </th>
  );
}

export function Td({ align = 'left', numeric, className = '', children, ...rest }: TdHTMLAttributes<HTMLTableCellElement> & { align?: 'left' | 'right' | 'center'; numeric?: boolean }) {
  return (
    <td
      className={`px-2.5 py-2 border-b border-border-tertiary align-middle whitespace-nowrap text-${align} ${numeric ? 'tabular-nums' : ''} ${className}`}
      {...rest}
    >
      {children}
    </td>
  );
}

export function Tr({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <tr className={`hover:bg-bg-secondary last:[&>td]:border-b-0 ${className}`}>{children}</tr>;
}
