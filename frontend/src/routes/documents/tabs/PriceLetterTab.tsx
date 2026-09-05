import { useEffect, useState, type FormEvent } from 'react';
import { Send } from 'lucide-react';
import { useSupermarkets } from '../../../hooks/useSupermarkets';
import { Card } from '../../../components/ui/Card';
import { Button } from '../../../components/ui/Button';
import { FormField, Input, Select, Textarea } from '../../../components/ui/Field';
import { useToast } from '../../../components/ui/Toast';
import { pdfApi } from '../../../api/pdf';
import { openBlobWindow, fillBlobWindow } from '../../../lib/openBlob';
import { ApiError } from '../../../api/client';
import { todayEAT } from '../../../lib/dates';
import { useCurrentPrice } from '../../../hooks/useInventory';

export function PriceLetterTab() {
  const { toast } = useToast();
  const { data: supermarkets } = useSupermarkets({ status: 'Active' });
  const { data: currentPrice } = useCurrentPrice();
  const [previousPrice, setPreviousPrice] = useState('');
  const [previousPriceTouched, setPreviousPriceTouched] = useState(false);
  const [newPrice, setNewPrice] = useState('');
  const [effectiveDate, setEffectiveDate] = useState(todayEAT());
  const [recipient, setRecipient] = useState<'all' | string>('all');
  const [message, setMessage] = useState('');
  const [includeStamp, setIncludeStamp] = useState(true);
  const [sending, setSending] = useState(false);

  // Prefill "previous price" from the recorded price once it loads, but
  // only if the sender hasn't already typed their own value — it's an
  // editable override, not just a display of the ledger.
  useEffect(() => {
    if (currentPrice && !previousPriceTouched) {
      setPreviousPrice(String(currentPrice.price_per_kg));
    }
  }, [currentPrice, previousPriceTouched]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const win = openBlobWindow();
    setSending(true);
    try {
      const blob = await pdfApi.priceChangeLetter({
        new_price: Number(newPrice),
        old_price: previousPrice ? Number(previousPrice) : undefined,
        effective_date: effectiveDate,
        message_body: message || undefined,
        supermarket_ids: recipient === 'all' ? undefined : [recipient],
        include_stamp: includeStamp,
      });
      fillBlobWindow(win, blob);
      toast('Price change letter generated', 'success');
    } catch (err) {
      win?.close();
      toast(err instanceof ApiError ? err.message : 'Could not generate letter', 'error');
    } finally {
      setSending(false);
    }
  }

  const recipientCount = recipient === 'all' ? (supermarkets?.length ?? 0) : 1;

  return (
    <Card className="max-w-xl">
      <form onSubmit={onSubmit}>
        <div className="grid grid-cols-2 gap-x-3">
          <FormField label="Previous price per KG (ETB)" required>
            <Input
              type="number"
              min="0"
              step="0.01"
              required
              value={previousPrice}
              onChange={(e) => { setPreviousPrice(e.target.value); setPreviousPriceTouched(true); }}
            />
          </FormField>
          <FormField label="New price per KG (ETB)" required>
            <Input type="number" min="0.01" step="0.01" required autoFocus value={newPrice} onChange={(e) => setNewPrice(e.target.value)} />
          </FormField>
        </div>
        <FormField label="Effective date" required>
          <Input type="date" required value={effectiveDate} onChange={(e) => setEffectiveDate(e.target.value)} />
        </FormField>
        <FormField label="Recipients">
          <Select value={recipient} onChange={(e) => setRecipient(e.target.value)}>
            <option value="all">All active supermarkets ({supermarkets?.length ?? 0})</option>
            {(supermarkets ?? []).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </Select>
        </FormField>
        <FormField label="Custom message">
          <Textarea rows={5} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Leave blank to use the standard notice wording." />
        </FormField>
        <label className="flex items-center gap-2 text-[12px] text-text-secondary mb-3.5">
          <input type="checkbox" checked={includeStamp} onChange={(e) => setIncludeStamp(e.target.checked)} />
          Include company stamp on signature
        </label>
        <Button type="submit" variant="primary" loading={sending} disabled={!newPrice || !previousPrice} className="w-full">
          <Send size={14} /> Generate letter{recipientCount > 1 ? ` (${recipientCount} pages)` : ''}
        </Button>
      </form>
    </Card>
  );
}
