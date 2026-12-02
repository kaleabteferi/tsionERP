import { useMemo, useState } from 'react';
import { Search, ReceiptText } from 'lucide-react';
import { usePayments } from '../../hooks/usePayments';
import { MetricCard } from '../../components/ui/Card';
import { Input, Select } from '../../components/ui/Field';
import { Table, Thead, Tr, Th, Td } from '../../components/ui/Table';
import { EmptyState } from '../../components/ui/EmptyState';
import { SkeletonRows } from '../../components/ui/Skeleton';
import { fmtE, fmtN } from '../../lib/money';
import { fmtDate } from '../../lib/dates';

type SortKey = 'date_desc' | 'date_asc' | 'amount_desc' | 'amount_asc';

export function PaymentsPage() {
  const { data: payments, isLoading } = usePayments();
  const [search, setSearch] = useState('');
  const [method, setMethod] = useState('');
  const [sort, setSort] = useState<SortKey>('date_desc');

  const methods = useMemo(() => Array.from(new Set((payments ?? []).map((p) => p.method))).sort(), [payments]);

  const filtered = useMemo(() => {
    let rows = payments ?? [];
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      rows = rows.filter((p) => p.supermarket_name?.toLowerCase().includes(q) || p.ref.toLowerCase().includes(q));
    }
    if (method) rows = rows.filter((p) => p.method === method);
    const sorted = [...rows];
    sorted.sort((a, b) => {
      switch (sort) {
        case 'date_asc': return a.payment_date.localeCompare(b.payment_date);
        case 'amount_desc': return Number(b.amount) - Number(a.amount);
        case 'amount_asc': return Number(a.amount) - Number(b.amount);
        default: return b.payment_date.localeCompare(a.payment_date);
      }
    });
    return sorted;
  }, [payments, search, method, sort]);

  const totalCollected = (payments ?? []).reduce((sum, p) => sum + Number(p.amount), 0);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2.5">
        <MetricCard label="Total collected" value={fmtE(totalCollected)} icon={ReceiptText} tone="success" />
        <MetricCard label="Transactions" value={fmtN(payments?.length ?? 0)} />
      </div>

      <div className="flex flex-wrap gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-text-tertiary" />
          <Input className="pl-8" placeholder="Search by supermarket or ref…" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <Select value={method} onChange={(e) => setMethod(e.target.value)} className="w-auto">
          <option value="">All methods</option>
          {methods.map((m) => <option key={m} value={m}>{m}</option>)}
        </Select>
        <Select value={sort} onChange={(e) => setSort(e.target.value as SortKey)} className="w-auto">
          <option value="date_desc">Newest first</option>
          <option value="date_asc">Oldest first</option>
          <option value="amount_desc">Amount: high to low</option>
          <option value="amount_asc">Amount: low to high</option>
        </Select>
      </div>

      {isLoading ? (
        <Table>
          <Thead><tr><Th>Ref</Th><Th>Supermarket</Th><Th align="right">Amount</Th><Th>Method</Th><Th>Date</Th></tr></Thead>
          <tbody><SkeletonRows rows={6} cols={5} /></tbody>
        </Table>
      ) : !filtered.length ? (
        <EmptyState icon={ReceiptText} title="No payments found" description="Payments are recorded from the Receivables page." />
      ) : (
        <Table>
          <Thead>
            <tr>
              <Th>Ref</Th>
              <Th>Supermarket</Th>
              <Th align="right">Amount</Th>
              <Th>Method</Th>
              <Th>Reference no.</Th>
              <Th>Date</Th>
            </tr>
          </Thead>
          <tbody>
            {filtered.map((p) => (
              <Tr key={p.id}>
                <Td className="font-medium text-[12.5px]">{p.ref}</Td>
                <Td>{p.supermarket_name}</Td>
                <Td numeric align="right" className="font-medium">{fmtE(p.amount)}</Td>
                <Td>{p.method}</Td>
                <Td className="text-text-secondary">{p.reference_no || '—'}</Td>
                <Td>{fmtDate(p.payment_date)}</Td>
              </Tr>
            ))}
          </tbody>
        </Table>
      )}
    </div>
  );
}
