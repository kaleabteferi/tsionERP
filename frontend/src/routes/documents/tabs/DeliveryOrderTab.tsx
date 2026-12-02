import { useState, type FormEvent } from 'react';
import { Send } from 'lucide-react';
import { useSupermarkets } from '../../../hooks/useSupermarkets';
import { useCurrentPrice } from '../../../hooks/useInventory';
import { Card } from '../../../components/ui/Card';
import { Button } from '../../../components/ui/Button';
import { FormField, Input, Select, Textarea } from '../../../components/ui/Field';
import { useToast } from '../../../components/ui/Toast';
import { pdfApi } from '../../../api/pdf';
import { openBlobWindow, fillBlobWindow } from '../../../lib/openBlob';
import { ApiError } from '../../../api/client';
import { todayEAT } from '../../../lib/dates';
import { fmtE } from '../../../lib/money';

export function DeliveryOrderTab() {
  const { toast } = useToast();
  const { data: supermarkets } = useSupermarkets({ status: 'Active' });
  const { data: price } = useCurrentPrice();
  const [supermarketId, setSupermarketId] = useState('');
  const [qty, setQty] = useState('');
  const [date, setDate] = useState(todayEAT());
  const [driver, setDriver] = useState('');
  const [notes, setNotes] = useState('');
  const [sending, setSending] = useState(false);

  const estimatedValue = price && qty ? Number(qty) * Number(price.price_per_kg) : 0;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const win = openBlobWindow();
    setSending(true);
    try {
      const blob = await pdfApi.deliveryOrder({
        supermarket_id: supermarketId,
        qty: Number(qty),
        delivery_date: date,
        driver: driver || undefined,
        notes: notes || undefined,
      });
      fillBlobWindow(win, blob);
      toast('Delivery order generated', 'success');
    } catch (err) {
      win?.close();
      toast(err instanceof ApiError ? err.message : 'Could not generate delivery order', 'error');
    } finally {
      setSending(false);
    }
  }

  return (
    <Card className="max-w-xl">
      <form onSubmit={onSubmit}>
        <FormField label="Supermarket" required>
          <Select required value={supermarketId} onChange={(e) => setSupermarketId(e.target.value)} autoFocus>
            <option value="">Select…</option>
            {(supermarkets ?? []).map((s) => <option key={s.id} value={s.id}>{s.name}{s.branch ? ` — ${s.branch}` : ''} ({s.code})</option>)}
          </Select>
        </FormField>
        <FormField label="Quantity (KG)" required>
          <Input type="number" min="0.01" step="0.01" required value={qty} onChange={(e) => setQty(e.target.value)} />
        </FormField>
        <FormField label="Delivery date">
          <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </FormField>
        <FormField label="Driver">
          <Input value={driver} onChange={(e) => setDriver(e.target.value)} />
        </FormField>
        <FormField label="Notes">
          <Textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
        </FormField>
        {qty && price && (
          <div className="text-[12px] text-text-secondary mb-3.5 bg-bg-secondary rounded-md px-2.5 py-2">
            Estimated value at {fmtE(price.price_per_kg)}/KG: <span className="font-semibold text-text-primary">{fmtE(estimatedValue)}</span>
          </div>
        )}
        <Button type="submit" variant="primary" loading={sending} disabled={!supermarketId || !qty} className="w-full">
          <Send size={14} /> Generate delivery order
        </Button>
      </form>
    </Card>
  );
}
