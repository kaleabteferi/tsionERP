import { useMemo, useState } from 'react';
import { FileText, Receipt, Paperclip, Search, Plus, X } from 'lucide-react';
import { useDeliveries } from '../../../hooks/useDeliveries';
import { Card } from '../../../components/ui/Card';
import { Button } from '../../../components/ui/Button';
import { FormField, Input, Textarea } from '../../../components/ui/Field';
import { fmtDate } from '../../../lib/dates';
import { fmtN } from '../../../lib/money';
import { pdfApi, type SalesReceiptOptions } from '../../../api/pdf';
import type { Delivery } from '../../../types/api';

interface ProductLine { name: string; qty: string }

export function ReceiptsTab() {
  const { data: deliveries } = useDeliveries();
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<Delivery | null>(null);
  const [adjustKg, setAdjustKg] = useState('0');
  const [adjustNote, setAdjustNote] = useState('');
  const [fsOverride, setFsOverride] = useState('');
  const [docDate, setDocDate] = useState('');
  const [bw, setBw] = useState(false);
  const [productLines, setProductLines] = useState<ProductLine[]>([]);

  const filtered = useMemo(() => {
    const rows = deliveries ?? [];
    if (!search.trim()) return rows.slice(0, 8);
    const q = search.trim().toLowerCase();
    return rows.filter((d) => d.fs_number.toLowerCase().includes(q) || d.supermarket_name?.toLowerCase().includes(q)).slice(0, 8);
  }, [deliveries, search]);

  function selectDelivery(d: Delivery) {
    setSelected(d);
    setAdjustKg('0');
    setAdjustNote('');
    setFsOverride('');
    setDocDate('');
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
      doc_date: docDate || undefined,
      bw,
    };
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[320px_1fr] gap-3">
      <Card>
        <div className="relative mb-2">
          <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-text-tertiary" />
          <Input className="pl-8" placeholder="Search FS# or supermarket…" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <div className="space-y-1 max-h-[420px] overflow-y-auto">
          {filtered.map((d) => (
            <button
              key={d.id}
              onClick={() => selectDelivery(d)}
              className={`w-full text-left px-2.5 py-2 rounded-md text-[12px] transition-colors ${
                selected?.id === d.id ? 'bg-brand-50 text-brand-700 font-medium' : 'hover:bg-bg-secondary text-text-primary'
              }`}
            >
              <div className="flex justify-between">
                <span className="font-mono text-[11px]">{d.fs_number}</span>
                <span className="text-text-tertiary">{fmtDate(d.delivery_date)}</span>
              </div>
              <div className="text-text-secondary">{d.supermarket_name}</div>
            </button>
          ))}
          {!filtered.length && <div className="text-[12px] text-text-tertiary text-center py-6">No deliveries found</div>}
        </div>
      </Card>

      <Card>
        {!selected ? (
          <div className="text-[13px] text-text-tertiary text-center py-12">Select a delivery on the left to generate its documents.</div>
        ) : (
          <div className="space-y-4">
            <div>
              <div className="text-[13px] font-semibold text-text-primary">{selected.fs_number} — {selected.supermarket_name}</div>
              <div className="text-[11px] text-text-secondary">Delivered {fmtN(selected.qty_delivered)} KG on {fmtDate(selected.delivery_date)}</div>
            </div>

            <div className="grid grid-cols-2 gap-x-3">
              <FormField label="Sales adjustment (± KG)">
                <Input type="number" step="0.01" value={adjustKg} onChange={(e) => setAdjustKg(e.target.value)} />
              </FormField>
              <FormField label="FS# override">
                <Input value={fsOverride} onChange={(e) => setFsOverride(e.target.value)} placeholder={selected.fs_number} />
              </FormField>
            </div>
            <FormField label="Adjustment note">
              <Textarea rows={2} value={adjustNote} onChange={(e) => setAdjustNote(e.target.value)} />
            </FormField>
            <FormField label="Receipt date override">
              <Input type="date" value={docDate} onChange={(e) => setDocDate(e.target.value)} />
            </FormField>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[12px] font-medium text-text-secondary">Product lines (optional — defaults to delivered qty)</span>
                <button
                  type="button"
                  onClick={() => setProductLines((lines) => [...lines, { name: 'Tsion Parboiled Brown Rice', qty: '' }])}
                  className="text-[11px] text-brand-700 font-medium inline-flex items-center gap-1"
                >
                  <Plus size={12} /> Add line
                </button>
              </div>
              {productLines.map((line, i) => (
                <div key={i} className="flex gap-2 mb-1.5">
                  <Input
                    className="flex-1"
                    value={line.name}
                    onChange={(e) => setProductLines((lines) => lines.map((l, idx) => (idx === i ? { ...l, name: e.target.value } : l)))}
                  />
                  <Input
                    type="number"
                    className="w-24"
                    placeholder="Qty"
                    value={line.qty}
                    onChange={(e) => setProductLines((lines) => lines.map((l, idx) => (idx === i ? { ...l, qty: e.target.value } : l)))}
                  />
                  <button onClick={() => setProductLines((lines) => lines.filter((_, idx) => idx !== i))} className="text-text-tertiary hover:text-danger-text">
                    <X size={16} />
                  </button>
                </div>
              ))}
            </div>

            <label className="flex items-center gap-2 text-[12px] text-text-secondary">
              <input type="checkbox" checked={bw} onChange={(e) => setBw(e.target.checked)} />
              Black & white print mode
            </label>

            <div className="flex flex-wrap gap-2 pt-2 border-t border-border-tertiary">
              <a href={pdfApi.deliveryNoteUrl(selected.id)} target="_blank" rel="noreferrer">
                <Button size="sm"><FileText size={13} /> Delivery note</Button>
              </a>
              <a href={pdfApi.salesReceiptUrl(selected.id, buildOptions())} target="_blank" rel="noreferrer">
                <Button size="sm" variant="primary"><Receipt size={13} /> Sales receipt</Button>
              </a>
              <a href={pdfApi.salesReceiptAttachmentUrl(selected.id, buildOptions())} target="_blank" rel="noreferrer">
                <Button size="sm"><Paperclip size={13} /> Attachment copy</Button>
              </a>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
