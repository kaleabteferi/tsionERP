import { useEffect, useRef, useState, type ReactNode } from 'react';

export function Dropdown({ trigger, children, align = 'right' }: { trigger: ReactNode; children: ReactNode; align?: 'left' | 'right' }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function onClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, [open]);

  return (
    <div className="relative inline-block" ref={ref}>
      <div onClick={() => setOpen((o) => !o)}>{trigger}</div>
      {open && (
        <div
          onClick={() => setOpen(false)}
          className={`absolute z-20 top-full mt-1.5 min-w-[190px] rounded-md border border-border-tertiary bg-bg-primary shadow-md p-1 ${
            align === 'right' ? 'right-0' : 'left-0'
          }`}
        >
          {children}
        </div>
      )}
    </div>
  );
}

interface DropdownItemProps {
  children: ReactNode;
  onClick?: () => void;
  href?: string;
  target?: string;
  rel?: string;
  danger?: boolean;
  disabled?: boolean;
}

export function DropdownItem({ children, onClick, href, target, rel, danger, disabled }: DropdownItemProps) {
  const className = `flex items-center gap-2.5 w-full px-2.5 py-2 rounded-[5px] text-[13px] text-left ${
    disabled
      ? 'opacity-40 cursor-not-allowed text-text-tertiary'
      : danger
        ? 'text-danger-text hover:bg-danger-bg'
        : 'text-text-primary hover:bg-brand-50'
  }`;

  if (href && !disabled) {
    return (
      <a href={href} target={target} rel={rel} className={className}>
        {children}
      </a>
    );
  }
  return (
    <button type="button" onClick={disabled ? undefined : onClick} disabled={disabled} className={className}>
      {children}
    </button>
  );
}

export function DropdownDivider() {
  return <div className="my-1 border-t border-border-tertiary" />;
}
