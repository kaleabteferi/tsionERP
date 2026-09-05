import { useState, type FormEvent } from 'react';
import { Modal } from '../../components/ui/Modal';
import { Button } from '../../components/ui/Button';
import { FormField, Input, Select, Textarea } from '../../components/ui/Field';
import { useToast } from '../../components/ui/Toast';
import { useCreateDelivery } from '../../hooks/useDeliveries';
import { useSupermarkets } from '../../hooks/useSupermarkets';
import { useInventorySummary } from '../../hooks/useInventory';
import { ApiError } from '../../api/client';
import { todayEAT } from '../../lib/dates';
import { fmtN } from '../../lib/money';

export function DeliveryFormModal({ onClose, defaultSupermarketId }: { onClose: () => void; defaultSupermarketId?: string }) {
  const { toast } = useToast();
  const { data: supermarkets } = useSupermarkets({ status: 'Active' });
  const { data: stock } = useInventorySummary();
  const createDelivery = useCreateDelivery();

  const [supermarketId, setSupermarketId] = useState(defaultSupermarketId ?? '');
  const [qty, setQty] = useState('');
  const [date, setDate] = useState(todayEAT());
  const [driver, setDriver] = useState('');
  const [notes, setNotes] = useState('');

  const available = stock ? Number(stock.current_qty) : undefined;
  const exceedsStock = available !== undefined && Number(qty) > available;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    try {
      await createDelivery.mutateAsync({
        supermarket_id: supermarketId,
        qty_delivered: Number(qty),
        delivery_date: date,
        driver: driver || undefined,
        notes: notes || undefined,
      });
      toast('Delivery created', 'success');
      onClose();
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'Could not create delivery', 'error');
    }
  }

  return (
    <Modal title="New delivery" onClose={onClose} size="sm">
      <form onSubmit={onSubmit}>
        <FormField label="Supermarket" required>
          <Select required value={supermarketId} onChange={(e) => setSupermarketId(e.target.value)} autoFocus>
            <option value="">Select…</option>
            {(supermarkets ?? []).map((s) => (
              <option key={s.id} value={s.id}>{s.name}{s.branch ? ` — ${s.branch}` : ''}</option>
            ))}
          </Select>
        </FormField>
        <FormField label="Quantity (KG)" required error={exceedsStock ? `Only ${fmtN(available)} KG available in warehouse` : undefined}>
          <Input type="number" min="0.01" step="0.01" required value={qty} onChange={(e) => setQty(e.target.value)} />
        </FormField>
        <FormField label="Delivery date" required>
          <Input type="date" required value={date} onChange={(e) => setDate(e.target.value)} />
        </FormField>
        <FormField label="Driver">
          <Input value={driver} onChange={(e) => setDriver(e.target.value)} />
        </FormField>
        <FormField label="Notes">
          <Textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
        </FormField>
        <div className="flex justify-end gap-2 mt-4">
          <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary" loading={createDelivery.isPending} disabled={!supermarketId || !qty}>Create delivery</Button>
        </div>
      </form>
    </Modal>
  );
}
