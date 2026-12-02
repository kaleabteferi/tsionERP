import { useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Search, AlertTriangle, Wallet, DollarSign } from 'lucide-react';
import { useSupermarkets } from '../../hooks/useSupermarkets';
import { useAging } from '../../hooks/useReports';
import { useCreatePayment } from '../../hooks/usePayments';
import { MetricCard } from '../../components/ui/Card';
import { Input, Select, FormField } from '../../components/ui/Field';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { Table, Thead, Tr, Th, Td } from '../../components/ui/Table';
import { Badge } from '../../components/ui/Badge';
import { ProgressBar } from '../../components/ui/ProgressBar';
import { EmptyState } from '../../components/ui/EmptyState';
import { SkeletonRows } from '../../components/ui/Skeleton';
import { useToast } from '../../components/ui/Toast';
import { fmtE, fmtN } from '../../lib/money';
import { fmtDate, todayEAT } from '../../lib/dates';
import { creditStatus, creditStatusLabel, creditUsagePct, type CreditStatus } from '../../lib/creditStatus';
import { ApiError } from '../../api/client';
import type { Supermarket } from '../../types/api';

type SortKey = 'outstanding_desc' | 'outstanding_asc' | 'usage_desc' | 'name_asc';

const STATUS_TONE: Record<CreditStatus, 'success' | 'warning' | 'danger'> = { good: 'success', near: 'warning', over: 'danger' };

function PaymentModal({ sm, onClose }: { sm: Supermarket; onClose: () => void }) {
  const { toast } = useToast();
  const createPayment = useCreatePayment();
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(todayEAT());
  const [method, setMethod] = useState('Bank Transfer');
  const [referenceNo, setReferenceNo] = useState('');

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    try {
      await createPayment.mutateAsync({
        supermarket_id: sm.id,
        amount: Number(amount),
        payment_date: date,
        method,
        reference_no: referenceNo || undefined,
      });
      toast(`Payment recorded for ${sm.name}`, 'success');
      onClose();
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'Could not record payment', 'error');
    }
  }

  return (
    <Modal title={`Record payment — ${sm.name}${sm.branch ? ` · ${sm.branch}` : ''} (${sm.code})`} onClose={onClose} size="sm">
      <div className="text-[12px] text-text-secondary mb-3">
        Outstanding: <span className="font-semibold text-text-primary">{fmtE(sm.outstanding)}</span>
      </div>
      <form onSubmit={onSubmit}>
        <FormField label="Amount (ETB)" required>
          <Input type="number" min="0.01" max={sm.outstanding} step="0.01" required autoFocus value={amount} onChange={(e) => setAmount(e.target.value)} />
        </FormField>
        <FormField label="Date" required>
          <Input type="date" required value={date} onChange={(e) => setDate(e.target.value)} />
        </FormField>
        <FormField label="Method">
          <Select value={method} onChange={(e) => setMethod(e.target.value)}>
            <option>Bank Transfer</option>
            <option>Cash</option>
            <option>Cheque</option>
            <option>Mobile Money</option>
          </Select>
        </FormField>
        <FormField label="Reference no.">
          <Input value={referenceNo} onChange={(e) => setReferenceNo(e.target.value)} />
        </FormField>
        <div className="flex justify-end gap-2 mt-4">
          <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary" loading={createPayment.isPending}>Record payment</Button>
        </div>
      </form>
    </Modal>
  );
}

export function ReceivablesPage() {
  const { data: supermarkets, isLoading } = useSupermarkets({ status: 'Active' });
  const { data: aging } = useAging();
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<SortKey>('outstanding_desc');
  const [payingFor, setPayingFor] = useState<Supermarket | null>(null);

  const agingByCode = useMemo(() => new Map((aging ?? []).map((a) => [a.code, a])), [aging]);

  const rows = useMemo(() => {
    let list = supermarkets ?? [];
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter((s) => s.name.toLowerCase().includes(q) || s.code.toLowerCase().includes(q) || s.branch?.toLowerCase().includes(q));
    }
    const sorted = [...list];
    sorted.sort((a, b) => {
      switch (sort) {
        case 'outstanding_asc': return Number(a.outstanding) - Number(b.outstanding);
        case 'usage_desc': return creditUsagePct(Number(b.outstanding), Number(b.credit_limit)) - creditUsagePct(Number(a.outstanding), Number(a.credit_limit));
        case 'name_asc': return a.name.localeCompare(b.name);
        default: return Number(b.outstanding) - Number(a.outstanding);
      }
    });
    return sorted;
  }, [supermarkets, search, sort]);

  const overLimit = (supermarkets ?? []).filter((s) => creditStatus(s.outstanding, s.credit_limit) === 'over');
  const totalOutstanding = (supermarkets ?? []).reduce((sum, s) => sum + Number(s.outstanding), 0);

  return (
    <div className="space-y-4">
      {overLimit.length > 0 && (
        <div className="space-y-1.5">
          {overLimit.map((s) => (
            <Link
              key={s.id}
              to={`/supermarkets/${s.id}`}
              className="flex items-center gap-2.5 px-3 py-2.5 rounded-md bg-danger-bg text-danger-text text-[12px] font-medium border border-danger-border/60"
            >
              <AlertTriangle size={15} className="shrink-0" />
              <span>{s.name} is over its credit limit ({fmtE(s.outstanding)} / {fmtE(s.credit_limit)})</span>
            </Link>
          ))}
        </div>
      )}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
        <MetricCard label="Total outstanding" value={fmtE(totalOutstanding)} icon={Wallet} tone="danger" />
        <MetricCard label="Over limit" value={overLimit.length} tone="danger" />
        <MetricCard label="Active supermarkets" value={fmtN(supermarkets?.length ?? 0)} />
        <MetricCard label="Avg. outstanding" value={fmtE(supermarkets?.length ? totalOutstanding / supermarkets.length : 0)} />
      </div>

      <div className="flex flex-wrap gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-text-tertiary" />
          <Input className="pl-8" placeholder="Search supermarkets or branches…" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <Select value={sort} onChange={(e) => setSort(e.target.value as SortKey)} className="w-auto">
          <option value="outstanding_desc">Outstanding: high to low</option>
          <option value="outstanding_asc">Outstanding: low to high</option>
          <option value="usage_desc">Credit usage: highest</option>
          <option value="name_asc">Name A–Z</option>
        </Select>
      </div>

      {isLoading ? (
        <Table>
          <Thead><tr><Th>Supermarket</Th><Th>Credit usage</Th><Th align="right">Outstanding</Th><Th>Status</Th><Th></Th></tr></Thead>
          <tbody><SkeletonRows rows={6} cols={5} /></tbody>
        </Table>
      ) : !rows.length ? (
        <EmptyState icon={DollarSign} title="No active supermarkets" />
      ) : (
        <Table>
          <Thead>
            <tr>
              <Th>Supermarket</Th>
              <Th>Credit usage</Th>
              <Th align="right">Outstanding</Th>
              <Th>Last payment</Th>
              <Th align="right">Action</Th>
            </tr>
          </Thead>
          <tbody>
            {rows.map((s) => {
              const status = creditStatus(s.outstanding, s.credit_limit);
              const pct = creditUsagePct(s.outstanding, s.credit_limit);
              const agingRow = agingByCode.get(s.code);
              return (
                <Tr key={s.id}>
                  <Td>
                    <Link to={`/supermarkets/${s.id}`} className="font-medium text-text-primary hover:text-brand-700">{s.name}</Link>
                      <div className="text-[12px] text-text-tertiary">{[s.branch, s.code].filter(Boolean).join(' · ')}</div>
                  </Td>
                  <Td className="min-w-[140px]">
                    <div className="flex items-center gap-2">
                      <div className="w-24"><ProgressBar pct={pct} tone={STATUS_TONE[status]} /></div>
                      <span className="text-[12px] text-text-tertiary num">{pct}%</span>
                    </div>
                  </Td>
                  <Td numeric align="right" className="font-medium">{fmtE(s.outstanding)}</Td>
                  <Td className="text-text-secondary">{fmtDate(agingRow?.last_payment_date)}</Td>
                  <Td align="right">
                    <div className="flex items-center justify-end gap-2">
                      <Badge tone={STATUS_TONE[status]}>{creditStatusLabel(status)}</Badge>
                      <Button size="sm" onClick={() => setPayingFor(s)} disabled={Number(s.outstanding) <= 0}>Record payment</Button>
                    </div>
                  </Td>
                </Tr>
              );
            })}
          </tbody>
        </Table>
      )}

      {payingFor && <PaymentModal sm={payingFor} onClose={() => setPayingFor(null)} />}
    </div>
  );
}
