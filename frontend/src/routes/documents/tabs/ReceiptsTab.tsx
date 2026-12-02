import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { FileText, Receipt, Paperclip, Search, Plus, X, Info } from 'lucide-react';
import { useDeliveries } from '../../../hooks/useDeliveries';
import { Card } from '../../../components/ui/Card';
import { Button } from '../../../components/ui/Button';
import { FormField, Input, Select, Textarea } from '../../../components/ui/Field';
import { fmtDate } from '../../../lib/dates';
import { fmtEthiopian } from '../../../lib/ethiopianDate';
import { fmtN } from '../../../lib/money';
import { pdfApi, type SalesReceiptOptions } from '../../../api/pdf';
import { metaApi } from '../../../api/meta';
import { openPdf } from '../../../lib/openBlob';
import { useToast } from '../../../components/ui/Toast';
import type { Delivery } from '../../../types/api';

interface ProductLine { name: string; qty: string }

const VAT_NOTE: Record<string, (rate: number) => string> = {
  inclusive: (r) => `Prices are shown as including VAT at ${r}%. Totals stay the same as before; the VAT inside them is shown separately.`,
  exclusive: (r) => `VAT at ${r}% is added on top of the price per KG.`,
  exempt: () => 'Documents mark this as a VAT-exempt supply.',
  none: () => 'No VAT lines are printed because no VAT registration number is configured. Set COMPANY_VAT_NO on the server once registered.',
};

export function ReceiptsTab() {
  const { toast } = useToast();
  const { data: deliveries } = useDeliveries();
  const { data: company } = useQuery({ queryKey: ['meta', 'company'], queryFn: metaApi.company, staleTime: Infinity });
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<Delivery | null>(null);
  const [adjustKg, setAdjustKg] = useState('0');
  const [adjustNote, setAdjustNote] = useState('');
  const [fsOverride, setFsOverride] = useState('');
  const [mrc, setMrc] = useState('');
  const [docDate, setDocDate] = useState('');
  const [copy, setCopy] = useState<'original' | 'copy'>('original');
  const [bw, setBw] = useState(false);
  const [productLines, setProductLines] = useState<ProductLine[]>([]);

  const filtered = useMemo(() => {
    const rows = deliveries ?? [];
    if (!search.trim()) return rows.slice(0, 10);
    const q = search.trim().toLowerCase();
    return rows.filter((d) => d.fs_number.toLowerCase().includes(q) || d.supermarket_name?.toLowerCase().includes(q)).slice(0, 10);
  }, [deliveries, search]);

  function selectDelivery(d: Delivery) {
    setSelected(d);
    setAdjustKg('0');
    setAdjustNote('');
    setFsOverride('');
    setDocDate('');
    setCopy('original');
    setProductLines([]);
  }

  function buildOptions(): SalesReceiptOptions {
    const lines = productLines
      .map((l) => ({ name: l.name.trim(), qty: Number(l.qty) }))
      .filter((l) => l.name && Number.isFinite(l.qty) && l.qty > 0);
    return {
      adjust_kg: Number(adjustKg || 0),
      adjust_note: adjustNote || undefined,
      product_lines: lines.length ? lines : undefined,
      fs_no: fsOverride || undefined,
      mrc: mrc || undefined,
      doc_date: docDate || undefined,
      copy,
      bw,
    };
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[320px_1fr] gap-4">
      <Card className="p-3">
        <div className="relative mb-2">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-tertiary" />
          <Input className="pl-9" placeholder="Search FS no. or supermarket" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <div className="space-y-0.5 max-h-[460px] overflow-y-auto">
          {filtered.map((d) => {
            const active = selected?.id === d.id;
            return (
              <button
                key={d.id}
                onClick={() => selectDelivery(d)}
                className={`relative w-full text-left pl-3.5 pr-3 py-2.5 rounded-md text-[13px] transition-colors ${
                  active ? 'bg-brand-50 text-brand-800' : 'hover:bg-bg-secondary text-text-primary'
                }`}
              >
                {active && <span className="absolute left-0 top-2 bottom-2 w-[3px] rounded-full bg-grain-500" aria-hidden="true" />}
                <div className="flex justify-between gap-2">
                  <span className="font-medium num">{d.fs_number}</span>
                  <span className="text-[12px] text-text-tertiary">{fmtDate(d.delivery_date)}</span>
                </div>
                <div className="text-[12.5px] text-text-secondary truncate">{d.supermarket_name}</div>
              </button>
            );
          })}
          {!filtered.length && <div className="text-[12.5px] text-text-tertiary text-center py-8">No deliveries match that search.</div>}
        </div>
      </Card>

      <Card className="p-5">
        {!selected ? (
          <div className="text-[13.5px] text-text-tertiary text-center py-16">Choose a delivery to prepare its receipt, attachment or delivery note.</div>
        ) : (
          <div className="space-y-5">
            <div>
              <div className="text-[16px] font-semibold text-text-primary tracking-[-0.01em]">
                {selected.fs_number} <span className="text-text-tertiary font-normal">for</span> {selected.supermarket_name}
              </div>
              <div className="text-[12.5px] text-text-secondary mt-0.5">
                {fmtN(selected.qty_delivered)} KG delivered on {fmtDate(selected.delivery_date)} ({fmtEthiopian(selected.delivery_date)})
              </div>
            </div>

            {company && (
              <div className="flex items-start gap-2 text-[12.5px] text-text-secondary bg-bg-secondary rounded-md px-3 py-2.5">
                <Info size={15} className="shrink-0 mt-px text-brand-500" />
                <span>{VAT_NOTE[company.vatMode]?.(company.vatRate)}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4">
              <FormField label="Fiscal receipt FS no." hint="As printed by the cash register. Leave blank to use the delivery number.">
                <Input value={fsOverride} onChange={(e) => setFsOverride(e.target.value)} placeholder={selected.fs_number} />
              </FormField>
              <FormField label="Cash register code (MRC)" hint="Optional. Uses the server setting when blank.">
                <Input value={mrc} onChange={(e) => setMrc(e.target.value)} placeholder="e.g. AAB0012345" />
              </FormField>
              <FormField label="Sold quantity adjustment (± KG)" hint="Negative for returns or unsold stock.">
                <Input type="number" step="0.01" value={adjustKg} onChange={(e) => setAdjustKg(e.target.value)} />
              </FormField>
              <FormField label="Receipt date">
                <Input type="date" value={docDate} onChange={(e) => setDocDate(e.target.value)} />
              </FormField>
            </div>
            <FormField label="Adjustment note">
              <Textarea rows={2} value={adjustNote} onChange={(e) => setAdjustNote(e.target.value)} placeholder="e.g. 12 KG returned damaged" />
            </FormField>

            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-[12.5px] font-medium text-text-primary">Product lines <span className="text-text-tertiary font-normal">(optional, defaults to the sold quantity)</span></span>
                <button
                  type="button"
                  onClick={() => setProductLines((lines) => [...lines, { name: 'Tsion Parboiled Brown Rice', qty: '' }])}
                  className="text-[12.5px] text-brand-700 font-medium inline-flex items-center gap-1 hover:underline"
                >
                  <Plus size={13} /> Add line
                </button>
              </div>
              {productLines.map((line, i) => (
                <div key={i} className="flex gap-2 mb-2">
                  <Input
                    className="flex-1"
                    aria-label={`Product ${i + 1}`}
                    value={line.name}
                    onChange={(e) => setProductLines((lines) => lines.map((l, idx) => (idx === i ? { ...l, name: e.target.value } : l)))}
                  />
                  <Input
                    type="number"
                    className="w-28"
                    placeholder="KG"
                    aria-label={`Quantity for product ${i + 1}`}
                    value={line.qty}
                    onChange={(e) => setProductLines((lines) => lines.map((l, idx) => (idx === i ? { ...l, qty: e.target.value } : l)))}
                  />
                  <button
                    onClick={() => setProductLines((lines) => lines.filter((_, idx) => idx !== i))}
                    aria-label="Remove line"
                    className="h-10 w-10 shrink-0 flex items-center justify-center rounded-md text-text-tertiary hover:bg-danger-bg hover:text-danger-text"
                  >
                    <X size={16} />
                  </button>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-end gap-x-6 gap-y-3">
              <label className="block">
                <span className="block text-[12.5px] font-medium text-text-primary mb-1.5">Print as</span>
                <Select value={copy} onChange={(e) => setCopy(e.target.value as 'original' | 'copy')} className="w-44">
                  <option value="original">Original</option>
                  <option value="copy">Copy</option>
                </Select>
              </label>
              <label className="flex items-center gap-2 h-10 text-[13px] text-text-secondary">
                <input type="checkbox" className="h-4 w-4 accent-[var(--brand-700)]" checked={bw} onChange={(e) => setBw(e.target.checked)} />
                Black and white
              </label>
            </div>

            <div className="flex flex-wrap gap-2 pt-4 border-t border-border-tertiary">
              <Button variant="primary" onClick={() => void openPdf(() => pdfApi.salesReceipt(selected.id, buildOptions()), toast)}><Receipt size={15} /> Sales receipt</Button>
              <Button onClick={() => void openPdf(() => pdfApi.salesReceiptAttachment(selected.id, buildOptions()), toast)}><Paperclip size={15} /> Fiscal receipt attachment</Button>
              <Button onClick={() => void openPdf(() => pdfApi.deliveryNote(selected.id, { copy, bw }), toast)}><FileText size={15} /> Delivery note</Button>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
