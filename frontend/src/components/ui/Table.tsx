import type { ReactNode, ThHTMLAttributes, TdHTMLAttributes } from 'react';

export function Table({ children }: { children: ReactNode }) {
  return (
    // min-w-full (not w-full) lets the table grow past the container's
    // width when content needs it, so overflow-x-auto actually scrolls
    // instead of squeezing every cell's text into a fixed-width column.
    <div className="overflow-x-auto rounded-lg border border-border-tertiary bg-bg-primary">
      <table className="min-w-full text-[13px] border-collapse">{children}</table>
    </div>
  );
}

export function Thead({ children }: { children: ReactNode }) {
  return <thead className="sticky top-0 bg-bg-secondary z-[1]">{children}</thead>;
}

const ALIGN = { left: 'text-left', right: 'text-right', center: 'text-center' } as const;

export function Th({ align = 'left', className = '', children, ...rest }: ThHTMLAttributes<HTMLTableCellElement> & { align?: 'left' | 'right' | 'center' }) {
  return (
    <th
      className={`px-3 py-2.5 text-[12px] font-medium text-text-secondary border-b border-border-tertiary whitespace-nowrap ${ALIGN[align]} ${className}`}
      {...rest}
    >
      {children}
    </th>
  );
}

export function Td({ align = 'left', numeric, className = '', children, ...rest }: TdHTMLAttributes<HTMLTableCellElement> & { align?: 'left' | 'right' | 'center'; numeric?: boolean }) {
  return (
    <td
      className={`px-3 py-2.5 border-b border-border-tertiary align-middle whitespace-nowrap ${ALIGN[align]} ${numeric ? 'num' : ''} ${className}`}
      {...rest}
    >
      {children}
    </td>
  );
}

export function Tr({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <tr className={`hover:bg-brand-50/60 last:[&>td]:border-b-0 ${className}`}>{children}</tr>;
}
