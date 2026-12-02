import { useState, type FormEvent } from 'react';
import { Modal } from '../../components/ui/Modal';
import { Button } from '../../components/ui/Button';
import { FormField, Input, Textarea } from '../../components/ui/Field';
import { useToast } from '../../components/ui/Toast';
import { useReportSales } from '../../hooks/useDeliveries';
import { ApiError } from '../../api/client';
import { fmtN } from '../../lib/money';
import type { Delivery } from '../../types/api';

export function ReportSalesModal({ delivery, onClose }: { delivery: Delivery; onClose: () => void }) {
  const { toast } = useToast();
  const reportSales = useReportSales();
  const [sold, setSold] = useState(String(delivery.qty_sold));
  const [returned, setReturned] = useState(String(delivery.qty_returned));
  const [notes, setNotes] = useState('');

  const total = Number(sold || 0) + Number(returned || 0);
  const exceedsDelivered = total > Number(delivery.qty_delivered);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    try {
      await reportSales.mutateAsync({ id: delivery.id, input: { qty_sold: Number(sold || 0), qty_returned: Number(returned || 0), notes: notes || undefined } });
      toast(`Sales updated for ${delivery.fs_number}`, 'success');
      onClose();
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'Could not update sales', 'error');
    }
  }

  return (
    <Modal title={`Report sales — ${delivery.fs_number}`} onClose={onClose} size="sm">
      <div className="text-[12px] text-text-secondary mb-3"><div className="font-semibold text-text-primary">{delivery.supermarket_name}{delivery.supermarket_branch ? ` — ${delivery.supermarket_branch}` : ''}{delivery.supermarket_code ? ` (${delivery.supermarket_code})` : ''}</div>Delivered: <span className="font-semibold text-text-primary">{fmtN(delivery.qty_delivered)} KG</span></div>
      <form onSubmit={onSubmit}>
        <FormField label="Total sold to date (KG)" required error={exceedsDelivered ? 'Sold + returned cannot exceed delivered quantity' : undefined}>
          <Input type="number" min="0" step="0.01" required autoFocus value={sold} onChange={(e) => setSold(e.target.value)} />
        </FormField>
        <FormField label="Total returned to date (KG)" required>
          <Input type="number" min="0" step="0.01" required value={returned} onChange={(e) => setReturned(e.target.value)} />
        </FormField>
        <FormField label="Notes">
          <Textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
        </FormField>
        <div className="flex justify-end gap-2 mt-4">
          <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary" loading={reportSales.isPending} disabled={exceedsDelivered}>Save</Button>
        </div>
      </form>
    </Modal>
  );
}
