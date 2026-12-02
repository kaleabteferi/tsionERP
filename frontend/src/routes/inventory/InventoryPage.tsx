import { useState, type FormEvent } from 'react';
import { PackagePlus, Tag, Package, TruckIcon, Store, RotateCcw } from 'lucide-react';
import { useInventorySummary, useInventoryTransactions, useCurrentPrice, useStockIn, useSetPrice } from '../../hooks/useInventory';
import { MetricCard } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { FormField, Input, Textarea } from '../../components/ui/Field';
import { Table, Thead, Tr, Th, Td } from '../../components/ui/Table';
import { Badge } from '../../components/ui/Badge';
import { EmptyState } from '../../components/ui/EmptyState';
import { SkeletonRows } from '../../components/ui/Skeleton';
import { useToast } from '../../components/ui/Toast';
import { fmtE, fmtN } from '../../lib/money';
import { fmtDate, todayEAT } from '../../lib/dates';
import { ApiError } from '../../api/client';

const TXN_BADGE: Record<string, { tone: 'success' | 'danger' | 'info' | 'warning'; label: string }> = {
  stock_in: { tone: 'success', label: 'Stock in' },
  stock_out: { tone: 'danger', label: 'Stock out' },
  return: { tone: 'info', label: 'Return' },
  adjustment: { tone: 'warning', label: 'Adjustment' },
};

function StockInModal({ onClose }: { onClose: () => void }) {
  const { toast } = useToast();
  const stockIn = useStockIn();
  const [qty, setQty] = useState('');
  const [note, setNote] = useState('');
  const [date, setDate] = useState(todayEAT());

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    try {
      await stockIn.mutateAsync({ qty: Number(qty), note: note || undefined, transaction_date: date });
      toast('Stock-in recorded', 'success');
      onClose();
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'Could not record stock-in', 'error');
    }
  }

  return (
    <Modal title="Record stock in" onClose={onClose} size="sm">
      <form onSubmit={onSubmit}>
        <FormField label="Quantity (KG)" required>
          <Input type="number" min="0.01" step="0.01" required value={qty} onChange={(e) => setQty(e.target.value)} autoFocus />
        </FormField>
        <FormField label="Date" required>
          <Input type="date" required value={date} onChange={(e) => setDate(e.target.value)} />
        </FormField>
        <FormField label="Note">
          <Textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Restock from supplier" />
        </FormField>
        <div className="flex justify-end gap-2 mt-4">
          <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary" loading={stockIn.isPending}>Save</Button>
        </div>
      </form>
    </Modal>
  );
}

function SetPriceModal({ onClose }: { onClose: () => void }) {
  const { toast } = useToast();
  const setPrice = useSetPrice();
  const [price, setPriceVal] = useState('');
  const [date, setDate] = useState(todayEAT());
  const [notes, setNotes] = useState('');

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    try {
      await setPrice.mutateAsync({ price_per_kg: Number(price), effective_date: date, notes: notes || undefined });
      toast('Price updated', 'success');
      onClose();
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'Could not update price', 'error');
    }
  }

  return (
    <Modal title="Set new price" onClose={onClose} size="sm">
      <form onSubmit={onSubmit}>
        <FormField label="Price per KG (ETB)" required>
          <Input type="number" min="0.01" step="0.01" required value={price} onChange={(e) => setPriceVal(e.target.value)} autoFocus />
        </FormField>
        <FormField label="Effective date" required>
          <Input type="date" required value={date} onChange={(e) => setDate(e.target.value)} />
        </FormField>
        <FormField label="Notes">
          <Textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
        </FormField>
        <div className="flex justify-end gap-2 mt-4">
          <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary" loading={setPrice.isPending}>Save</Button>
        </div>
      </form>
    </Modal>
  );
}

export function InventoryPage() {
  const { data: summary, isLoading } = useInventorySummary();
  const { data: transactions, isLoading: txnsLoading } = useInventoryTransactions();
  const { data: price } = useCurrentPrice();
  const [modal, setModal] = useState<'stock-in' | 'price' | null>(null);

  const balanceCheck = summary
    ? Number(summary.total_received) - Number(summary.total_distributed) + Number(summary.total_returned)
    : 0;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-[12px] text-text-secondary">
          Current price: <span className="font-semibold text-text-primary">{price ? fmtE(price.price_per_kg) : '—'}/KG</span>
        </div>
        <div className="flex gap-2">
          <Button size="sm" onClick={() => setModal('price')}>
            <Tag size={14} /> Set price
          </Button>
          <Button size="sm" variant="primary" onClick={() => setModal('stock-in')}>
            <PackagePlus size={14} /> Stock in
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
        <MetricCard label="Warehouse stock" value={isLoading ? '…' : `${fmtN(summary?.current_qty)} KG`} icon={Package} />
        <MetricCard label="Total received" value={isLoading ? '…' : `${fmtN(summary?.total_received)} KG`} icon={PackagePlus} tone="success" />
        <MetricCard label="Distributed" value={isLoading ? '…' : `${fmtN(summary?.total_distributed)} KG`} icon={TruckIcon} />
        <MetricCard label="At supermarkets" value={isLoading ? '…' : `${fmtN(summary?.at_supermarkets)} KG`} icon={Store} tone="warning" />
      </div>

      {summary && (
        <div className="text-[12px] text-text-tertiary bg-bg-secondary rounded-md px-3 py-2 flex items-start gap-1.5">
          <RotateCcw size={12} className="shrink-0 mt-0.5" />
          <span>
            Balance check: {fmtN(summary.total_received)} received − {fmtN(summary.total_distributed)} distributed + {fmtN(summary.total_returned)} returned = {fmtN(balanceCheck)} KG expected
            {Math.abs(balanceCheck - Number(summary.current_qty)) > 0.5 && (
              <span className="text-warning-text font-medium"> (recorded stock is {fmtN(summary.current_qty)} KG — differs, likely from history predating this ledger)</span>
            )}
          </span>
        </div>
      )}

      <div>
        <h2 className="text-[14.5px] font-semibold text-text-primary tracking-[-0.01em] mb-2">Transaction history</h2>
        {txnsLoading ? (
          <Table>
            <Thead><tr><Th>Type</Th><Th>Ref</Th><Th align="right">Qty</Th><Th>Note</Th><Th>Date</Th></tr></Thead>
            <tbody><SkeletonRows rows={6} cols={5} /></tbody>
          </Table>
        ) : !transactions?.length ? (
          <EmptyState icon={Package} title="No inventory transactions yet" />
        ) : (
          <Table>
            <Thead>
              <tr>
                <Th>Type</Th>
                <Th>Ref</Th>
                <Th align="right">Qty (KG)</Th>
                <Th>Note</Th>
                <Th>Date</Th>
              </tr>
            </Thead>
            <tbody>
              {transactions.map((t) => {
                const badge = TXN_BADGE[t.type] ?? { tone: 'info' as const, label: t.type };
                return (
                  <Tr key={t.id}>
                    <Td><Badge tone={badge.tone}>{badge.label}</Badge></Td>
                    <Td className="font-medium text-[12.5px]">{t.ref}</Td>
                    <Td numeric align="right">{fmtN(t.qty)}</Td>
                    <Td className="text-text-secondary">{t.note || '—'}</Td>
                    <Td>{fmtDate(t.transaction_date)}</Td>
                  </Tr>
                );
              })}
            </tbody>
          </Table>
        )}
      </div>

      {modal === 'stock-in' && <StockInModal onClose={() => setModal(null)} />}
      {modal === 'price' && <SetPriceModal onClose={() => setModal(null)} />}
    </div>
  );
}
