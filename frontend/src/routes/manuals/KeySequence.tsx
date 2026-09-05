import type { ReactNode } from 'react';
import { ChevronRight } from 'lucide-react';
import { encodeWord } from './asciiCodes';

export type StepKind = 'key' | 'value';

export interface Step {
  label: string;
  kind?: StepKind;
  sub?: string; // small caption under the chip, e.g. an Amharic hint
}

// A single button chip. "key" = an actual physical key on the register
// (solid, bevelled, like a real keycap). "value" = something you type in
// (dashed outline, monospace) — visually distinct so a reader can tell at a
// glance what's a press vs. what's an entry.
function Chip({ label, kind = 'key', sub }: Step) {
  const isKey = kind === 'key';
  return (
    <div className="flex flex-col items-center shrink-0">
      <div
        className={
          isKey
            ? 'min-w-[44px] h-9 px-2.5 flex items-center justify-center rounded-md bg-gradient-to-b from-surface-700 to-surface-900 text-surface-text text-[11.5px] font-semibold shadow-md border border-surface-border'
            : 'min-w-[44px] h-9 px-2.5 flex items-center justify-center rounded-md border-2 border-dashed border-brand-300 bg-brand-50 text-brand-700 text-[11.5px] font-mono font-semibold'
        }
      >
        {label}
      </div>
      {sub && <div className="text-[9.5px] text-text-tertiary mt-1 text-center max-w-[80px] leading-tight">{sub}</div>}
    </div>
  );
}

export function KeySequence({ steps, className = '' }: { steps: Step[]; className?: string }) {
  return (
    <div className={`flex flex-wrap items-start gap-1.5 ${className}`}>
      {steps.map((step, i) => (
        <div key={i} className="flex items-center gap-1.5">
          <Chip {...step} />
          {i < steps.length - 1 && <ChevronRight size={14} className="text-text-tertiary shrink-0 mt-4" />}
        </div>
      ))}
    </div>
  );
}

// A physical key press, e.g. key('ST', 'confirm').
export const key = (label: string, sub?: string): Step => ({ label, kind: 'key', sub });
// A typed/entered value, e.g. val('9999').
export const val = (label: string, sub?: string): Step => ({ label, kind: 'value', sub });

// Spells a word out as the chip sequence you'd actually press on the name
// entry keys — two-key letters (e.g. 4 then PAY for "N") both get the
// source letter as a caption, so it's clear they're one letter, not two.
export function nameSteps(word: string): Step[] {
  return encodeWord(word).flatMap(({ char, code }) => {
    const display = char === ' ' ? '␣' : char;
    if (!code) return [val(display, 'no key mapped')];
    return code.selector ? [val(code.prefix, display), val(code.selector, display)] : [val(code.prefix, display)];
  });
}

export function SequenceBlock({ title, steps, note }: { title?: string; steps: Step[]; note?: ReactNode }) {
  return (
    <div className="bg-bg-secondary rounded-lg p-3 overflow-x-auto">
      {title && <div className="text-[11px] font-semibold text-text-secondary uppercase tracking-wide mb-2">{title}</div>}
      <KeySequence steps={steps} />
      {note && <div className="text-[11px] text-text-tertiary mt-2.5">{note}</div>}
    </div>
  );
}
