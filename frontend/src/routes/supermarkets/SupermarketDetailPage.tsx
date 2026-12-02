import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Pencil, Phone, Mail, MapPin, FileBadge } from 'lucide-react';
import { useSupermarket } from '../../hooks/useSupermarkets';
import { Card, MetricCard } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { ProgressBar } from '../../components/ui/ProgressBar';
import { Table, Thead, Tr, Th, Td } from '../../components/ui/Table';
import { EmptyState } from '../../components/ui/EmptyState';
import { Skeleton } from '../../components/ui/Skeleton';
import { fmtE, fmtN } from '../../lib/money';
import { fmtDate } from '../../lib/dates';
import { creditStatus, creditStatusLabel, creditUsagePct } from '../../lib/creditStatus';
import { SupermarketFormModal } from './SupermarketFormModal';

const STATUS_TONE = { good: 'success', near: 'warning', over: 'danger' } as const;

export function SupermarketDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { data: sm, isLoading } = useSupermarket(id);
  const [editing, setEditing] = useState(false);

  if (isLoading || !sm) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-32" />
      </div>
    );
  }

  const status = creditStatus(sm.outstanding, sm.credit_limit);
  const pct = creditUsagePct(sm.outstanding, sm.credit_limit);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <Link to="/supermarkets" className="inline-flex items-center gap-1.5 text-[12px] text-text-secondary hover:text-text-primary">
          <ArrowLeft size={14} /> Back to Supermarkets
        </Link>
        <Button size="sm" onClick={() => setEditing(true)}><Pencil size={13} /> Edit</Button>
      </div>

      <Card>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-base font-semibold text-text-primary">{sm.name}</h1>
              <span className="font-medium text-[12.5px] text-text-tertiary">{sm.code}</span>
              <Badge tone={sm.status === 'Active' ? 'success' : 'neutral'}>{sm.status}</Badge>
            </div>
            {sm.branch && <div className="text-[12px] text-text-secondary mt-0.5">{sm.branch}</div>}
            <div className="flex flex-wrap gap-x-4 gap-y-1 mt-3 text-[12px] text-text-secondary">
              {sm.contact_name && <span>{sm.contact_name}</span>}
              {sm.phone && <span className="inline-flex items-center gap-1"><Phone size={12} />{sm.phone}</span>}
              {sm.email && <span className="inline-flex items-center gap-1"><Mail size={12} />{sm.email}</span>}
              {sm.address && <span className="inline-flex items-center gap-1"><MapPin size={12} />{sm.address}</span>}
              {sm.tin && <span className="inline-flex items-center gap-1"><FileBadge size={12} />TIN {sm.tin}</span>}
            </div>
          </div>
          <div className="w-full sm:w-56 shrink-0">
            <div className="flex justify-between text-[12px] text-text-secondary mb-1">
              <span>Credit usage</span>
              <span className="num">{pct}%</span>
            </div>
            <ProgressBar pct={pct} tone={STATUS_TONE[status]} />
            <div className="mt-1 text-[12px] text-text-tertiary">
              <Badge tone={STATUS_TONE[status]}>{creditStatusLabel(status)}</Badge>
            </div>
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
        <MetricCard label="Outstanding" value={fmtE(sm.outstanding)} tone="danger" />
        <MetricCard label="Credit limit" value={fmtE(sm.credit_limit)} />
        <MetricCard label="Consignment stock" value={`${fmtN(sm.consignment_stock)} KG`} />
        <MetricCard label="Payment terms" value={sm.payment_terms} />
      </div>

      <div>
        <h2 className="text-[14.5px] font-semibold text-text-primary tracking-[-0.01em] mb-2">Delivery history</h2>
        {!sm.deliveries?.length ? (
          <EmptyState title="No deliveries yet" />
        ) : (
          <Table>
            <Thead><tr><Th>FS#</Th><Th align="right">Delivered</Th><Th align="right">Sold</Th><Th align="right">Balance</Th><Th>Date</Th></tr></Thead>
            <tbody>
              {sm.deliveries.map((d) => (
                <Tr key={d.id}>
                  <Td className="font-medium text-[12.5px]">{d.fs_number}</Td>
                  <Td numeric align="right">{fmtN(d.qty_delivered)} KG</Td>
                  <Td numeric align="right">{fmtN(d.qty_sold)} KG</Td>
                  <Td numeric align="right">{fmtN(d.qty_balance)} KG</Td>
                  <Td>{fmtDate(d.delivery_date)}</Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        )}
      </div>

      <div>
        <h2 className="text-[14.5px] font-semibold text-text-primary tracking-[-0.01em] mb-2">Payment history</h2>
        {!sm.payments?.length ? (
          <EmptyState title="No payments yet" />
        ) : (
          <Table>
            <Thead><tr><Th>Ref</Th><Th align="right">Amount</Th><Th>Method</Th><Th>Date</Th></tr></Thead>
            <tbody>
              {sm.payments.map((p) => (
                <Tr key={p.id}>
                  <Td className="font-medium text-[12.5px]">{p.ref}</Td>
                  <Td numeric align="right" className="font-medium">{fmtE(p.amount)}</Td>
                  <Td>{p.method}</Td>
                  <Td>{fmtDate(p.payment_date)}</Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        )}
      </div>

      {editing && <SupermarketFormModal sm={sm} onClose={() => setEditing(false)} />}
    </div>
  );
}
