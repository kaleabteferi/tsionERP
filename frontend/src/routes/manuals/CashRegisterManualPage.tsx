import { useMemo, useState, type ReactNode } from 'react';
import {
  Tag, ShoppingCart, Repeat, FileBarChart, CalendarRange, AlertTriangle,
  Undo2, CreditCard, FileSpreadsheet, CalendarCheck, PhoneCall, ClipboardCheck,
  Archive, Keyboard, Search,
} from 'lucide-react';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Input } from '../../components/ui/Field';
import { KeySequence, SequenceBlock, key, val, nameSteps } from './KeySequence';
import { encodeWord } from './asciiCodes';
import { TinSaleHelper } from './TinSaleHelper';

// ── Data transcribed directly from the printed/handwritten operating
// manual (mixed Amharic/English). Where the manual gives both a procedure
// and a worked example, both are kept so the sequence can be checked
// against a real case. ────────────────────────────────────────────────

const sections = [
  { id: 'encoding', label: 'Item Encoding', icon: Tag },
  { id: 'fixed-price', label: 'Sale — Fixed Price', icon: ShoppingCart },
  { id: 'variable-price', label: 'Sale — Variable Price', icon: Repeat },
  { id: 'z-report', label: 'Daily Z-Report', icon: FileBarChart },
  { id: 'monthly-report', label: 'Monthly / Annual', icon: CalendarRange },
  { id: 'notes', label: 'Important Notes', icon: AlertTriangle },
  { id: 'ascii', label: 'Name Entry Codes', icon: Keyboard },
];

function SectionCard({ id, title, subtitle, children }: { id: string; title: string; subtitle?: string; children: ReactNode }) {
  return (
    <Card id={id} className="scroll-mt-4">
      <div className="mb-3">
        <h2 className="text-[14px] font-semibold text-text-primary">{title}</h2>
        {subtitle && <p className="text-[12px] text-text-secondary mt-0.5">{subtitle}</p>}
      </div>
      <div className="space-y-3">{children}</div>
    </Card>
  );
}

const remarks = [
  {
    icon: Undo2,
    title: 'Voiding a sale',
    body: 'Before pressing Total, press 99 then VD to void the transaction instead of completing it.',
  },
  {
    icon: CreditCard,
    title: 'Credit sales',
    body: 'To issue on credit, press ALT + PAY before the ST → Total step, instead of completing a normal cash total.',
  },
  {
    icon: FileSpreadsheet,
    title: 'Bulk item lists',
    body: 'If there are many items to encode, prepare the list in Excel (in English) and bring it on a CD — the machine can load it directly instead of typing each one in by hand.',
  },
  {
    icon: CalendarCheck,
    title: 'Annual inspection',
    body: 'The machine must be inspected annually and on schedule. Confirm the inspection due date when the machine is issued.',
  },
  {
    icon: PhoneCall,
    title: 'Report issues promptly',
    body: 'Notify the responsible office as soon as the machine breaks down, or when its annual inspection date is coming up.',
  },
  {
    icon: ClipboardCheck,
    title: "Don't forget the training form",
    body: 'Bring the training completion form when coming in for training on the device.',
  },
  {
    icon: Archive,
    title: 'Journal (EJ) backups',
    body: 'When the EJ (journal) roll runs out, copy the data to CD and keep those records properly for 5 to 10 years.',
  },
];

export function CashRegisterManualPage() {
  const [search, setSearch] = useState('GREEN TEA');
  const encoded = useMemo(() => encodeWord(search.toUpperCase()), [search]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-lg font-semibold text-text-primary">Cash Register Manual</h1>
          <p className="text-[12px] text-text-secondary">Transcribed from the printed operating manual — item encoding, sales, and reports</p>
        </div>
        <Badge tone="info">Register Operations</Badge>
      </div>

      {/* Quick nav */}
      <div className="flex flex-wrap gap-1.5">
        {sections.map((s) => (
          <a
            key={s.id}
            href={`#${s.id}`}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-bg-primary border border-border-tertiary text-[11.5px] font-medium text-text-secondary hover:text-brand-700 hover:border-brand-300 shadow-sm"
          >
            <s.icon size={13} /> {s.label}
          </a>
        ))}
      </div>

      <div className="rounded-lg bg-bg-secondary border border-border-secondary px-3 py-2.5 text-[12px] text-text-secondary">
        <span className="font-semibold text-text-primary">How to read this page: </span>
        solid dark keys (<span className="inline-block px-1.5 py-0.5 rounded bg-surface-900 text-surface-text text-[10px] font-semibold mx-0.5">ST</span>) are physical buttons to press, in order, left to right. Dashed outline chips
        (<span className="inline-block px-1.5 py-0.5 rounded border-2 border-dashed border-brand-300 bg-brand-50 text-brand-700 text-[10px] font-mono font-semibold mx-0.5">9999</span>) are numbers or text you type in at that step.
      </div>

      {/* 1. Item / Service Encoding */}
      <SectionCard id="encoding" title="1. Item / Service Encoding" subtitle="የሚሸጡ እቃዎች ስም ዝርዝር ለማስገባት — entering the name and details of an item to be sold">
        <SequenceBlock
          title="Main sequence"
          steps={[
            key('Mode', '↑ / ↓ until "Program" shows'),
            key('Prog'),
            val('9999'),
            key('CLK/OK'),
            val('Item code'),
            key('PLU'),
            key('ST'),
            val('Price', 'before VAT'),
            key('ST'),
            key('Dept'),
            val('Dept no.'),
            key('ST'),
            key('Name'),
            val('spell via name-entry keys', 'see § Name Entry Codes'),
            key('ST'),
            key('BC'),
            key('ST'),
            key('Stock'),
            key('ST'),
          ]}
        />
        <SequenceBlock
          title="Worked example — code 2 = GREEN TEA, ETB 12.50"
          steps={[
            key('Mode'), key('Prog'), val('9999'), key('CLK/OK'), val('2'), key('PLU'), key('ST'),
            val('12.50'), key('ST'), key('Dept'), val('1'), key('ST'),
            ...nameSteps('GREEN TEA'),
            key('ST'), key('BC'), key('ST'), key('Stock'), key('ST'),
          ]}
        />
      </SectionCard>

      {/* 2. Sale - Fixed Price */}
      <SectionCard id="fixed-price" title="2. Sale — Fixed Price" subtitle="ተመሳሳይ ዋጋ ላላቸው እቃዎች ሽያጭ — for items whose price is already set from encoding">
        <SequenceBlock
          title="i. Single item — አንድ ዕቃ ለመሸጥ"
          steps={[key('Mode'), key('SALE'), val('9999'), key('CLK/OK'), val('Item code'), key('PLU'), key('ST', 'confirm'), key('Total')]}
          note="If the entry was wrong: press 99 then VD instead of Total."
        />
        <SequenceBlock
          title="ii. With quantity — ብዙ እቃ ለመሸጥ"
          steps={[key('Mode'), key('SALE'), val('9999'), key('CLK/OK'), val('Qty'), key('Qty'), val('Item code'), key('PLU'), key('ST', 'confirm'), key('Total')]}
        />
        <SequenceBlock
          title="iii. Several different items in one sale — ለተለያዩ እቃዎች"
          steps={[
            key('Mode'), key('SALE'), val('9999'),
            val('Qty', 'item 1'), key('Qty'), val('Code', 'item 1'), key('PLU'),
            val('Qty', 'item 2'), key('Qty'), val('Code', 'item 2'), key('PLU'),
            key('ST', 'confirm'), key('Total'),
          ]}
          note="Repeat the Qty → code → PLU group for each additional item before pressing ST → Total."
        />
      </SectionCard>

      {/* 3. Sale - Variable Price */}
      <SectionCard id="variable-price" title="3. Sale — Variable Price" subtitle="ዋጋ እየቀያየሩ ለመሸጥ — for items priced at the counter instead of a fixed encoded price">
        <SequenceBlock
          title="i. Single item — አንድ ዕቃ ለመሸጥ"
          steps={[key('Mode'), key('SALE'), val('9999'), key('CLK/OK'), val('Price', 'before VAT'), key('CLK'), val('Item code'), key('PLU'), key('ST', 'confirm'), key('Total')]}
        />
        <SequenceBlock
          title="ii. With quantity — በብዛት ለመሸጥ"
          steps={[
            key('Mode'), key('SALE'), val('9999'), key('CLK/OK'), val('Price', 'before VAT'), key('CLK'),
            val('Qty'), key('Qty'), val('Item code'), key('PLU'), key('ST', 'confirm'), key('Total'),
          ]}
        />
        <SequenceBlock
          title="iii. With buyer TIN — በቲን ቁጥር ለመሸጥ"
          steps={[
            key('Mode'), key('SALE'), val('9999'), key('CLK/OK'), val('1'), key('ST'),
            val('Buyer TIN no.'), key('ST'), val('Price', 'before VAT'), key('CLK'),
            val('Qty'), key('Qty'),
            val('Item code'), key('PLU'),
            val('Company name', 'via name-entry keys'),
            key('ST', 'confirm'), key('Total'),
          ]}
          note="Try this one live, with a real supermarket's TIN and name, below."
        />
        <TinSaleHelper />
      </SectionCard>

      {/* 4. Daily Z-Report */}
      <SectionCard id="z-report" title="4. Daily Z-Report" subtitle="የቀን ሪፖርት — newer machines print this automatically at end of day">
        <SequenceBlock steps={[key('Mode'), key('Z-Report'), val('9999'), key('CLK/OK'), key('Total')]} />
      </SectionCard>

      {/* 5. Monthly / Annual Report */}
      <SectionCard id="monthly-report" title="5. Monthly / Annual Report" subtitle="ወርሃዊ እና ዓመታዊ ሪፖርት">
        <SequenceBlock
          steps={[
            key('Mode'), key('FM'), val('9999'), key('CLK/OK'), val('11'), key('ST'),
            val('Start date'), key('QTY'), val('End date'), key('VD'),
          ]}
        />
        <div className="rounded-md bg-warning-bg border border-warning-border/60 px-3 py-2 text-[12px] text-warning-text">
          Dates must be entered in the <strong>Gregorian</strong> calendar, as DDMMYY. Example — for Ethiopian month Meskerem 2010:
          from <span className="font-mono font-semibold">110917</span> to <span className="font-mono font-semibold">101017</span>.
        </div>
      </SectionCard>

      {/* 6. Remarks */}
      <SectionCard id="notes" title="6. Important Notes" subtitle="ማስታወሻ — remarks from the manual worth keeping in mind day to day">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          {remarks.map((r) => (
            <div key={r.title} className="flex gap-2.5 rounded-md border border-border-tertiary bg-bg-secondary p-3">
              <div className="h-7 w-7 rounded-md bg-bg-primary border border-border-tertiary flex items-center justify-center text-brand-700 shrink-0">
                <r.icon size={14} />
              </div>
              <div>
                <div className="text-[12px] font-semibold text-text-primary">{r.title}</div>
                <div className="text-[11.5px] text-text-secondary mt-0.5">{r.body}</div>
              </div>
            </div>
          ))}
        </div>
      </SectionCard>

      {/* 7. ASCII / name entry reference + live encoder */}
      <SectionCard id="ascii" title="7. Name Entry Codes" subtitle="የሚሸጡ እቃዎችን ስም ለማስገባት የሚያገለግል ኮድ — how each letter/number is typed when naming an item">
        <div className="rounded-lg border border-border-tertiary bg-bg-primary p-3">
          <div className="text-[11px] font-semibold text-text-secondary uppercase tracking-wide mb-2 flex items-center gap-1.5">
            <Search size={13} /> Try it — type a name, see the exact keys to press
          </div>
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="e.g. GREEN TEA" className="mb-3" />
          <div className="overflow-x-auto">
            <KeySequence
              steps={encoded.flatMap(({ char, code }) => {
                const display = char === ' ' ? '␣' : char;
                if (!code) return [val(display, 'no key mapped')];
                return code.selector ? [val(code.prefix, display), val(code.selector, display)] : [val(code.prefix, display)];
              })}
            />
          </div>
          {encoded.some((e) => !e.code) && (
            <div className="text-[11px] text-danger-text mt-2">
              One or more characters don't have a known key mapping — check spelling or use an allowed symbol.
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-1.5">
          {[
            ['A', '41'], ['B', '42'], ['C', '43'], ['D', '44'], ['E', '45'], ['F', '46'], ['G', '47'], ['H', '48'],
            ['I', '49'], ['J', '4 → 01'], ['K', '4 → 02'], ['L', '4 → 03'], ['M', '4 → 04'], ['N', '4 → PAY'], ['O', '4 → PLU'], ['P', '50'],
            ['Q', '51'], ['R', '52'], ['S', '53'], ['T', '54'], ['U', '55'], ['V', '56'], ['W', '57'], ['X', '58'],
            ['Y', '59'], ['Z', '5 → 01'], ['0–9', '30–39'], ['SPACE', '20'], ['( )', '28 / 29'], ['.', '2 → PAY'], ['-', '2 → 04'], ['&', '26'],
          ].map(([label, code]) => (
            <div key={label} className="rounded-md bg-bg-secondary px-2 py-1.5 text-center">
              <div className="text-[12px] font-semibold text-text-primary">{label}</div>
              <div className="text-[10.5px] font-mono text-text-tertiary">{code}</div>
            </div>
          ))}
        </div>
        <p className="text-[11px] text-text-tertiary">
          Digits 4, 6, 7, 8 (34/36/37/38) follow the same 30 + digit pattern confirmed by the other digits in the manual, and aren't
          printed explicitly in the source table. A few of the less common symbol codes are read from a partially worn scan —
          double-check those specific ones (?, ", *, \) against the physical machine if you need them.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
          {[
            ['COFFEE', 'C O F F E E'],
            ['PAYMENT', 'P A Y M E N T'],
            ['RENTAL', 'R E N T A L'],
            ['SHIRO', 'S H I R O'],
            ['2L WATER', '2 L _ W A T E R'],
            ['T-SHIRT', 'T - S H I R T'],
          ].map(([word]) => (
            <button
              key={word}
              onClick={() => setSearch(word)}
              className="text-left rounded-md border border-border-tertiary bg-bg-primary hover:border-brand-300 px-2.5 py-2 text-[12px] font-medium text-text-primary"
            >
              {word}
            </button>
          ))}
        </div>
      </SectionCard>
    </div>
  );
}
