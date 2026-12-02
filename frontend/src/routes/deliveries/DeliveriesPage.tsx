import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, Plus, Truck, FileText, Receipt, ClipboardList, Trash2, MoreVertical } from 'lucide-react';
import { useDeleteDelivery, useDeliveries } from '../../hooks/useDeliveries';
import { MetricCard } from '../../components/ui/Card';
import { Input, Select } from '../../components/ui/Field';
import { Button } from '../../components/ui/Button';
import { Table, Thead, Tr, Th, Td } from '../../components/ui/Table';
import { Badge } from '../../components/ui/Badge';
import { ProgressBar } from '../../components/ui/ProgressBar';
import { EmptyState } from '../../components/ui/EmptyState';
import { SkeletonRows } from '../../components/ui/Skeleton';
import { Dropdown, DropdownItem, DropdownDivider } from '../../components/ui/Dropdown';
import { useToast } from '../../components/ui/Toast';
import { fmtN } from '../../lib/money';
import { fmtDate } from '../../lib/dates';
import { pdfApi, preloadPdf } from '../../api/pdf';
import { openPdf } from '../../lib/openBlob';
import { ApiError } from '../../api/client';
import { DeliveryFormModal } from './DeliveryFormModal';
import { ReportSalesModal } from './ReportSalesModal';
import type { Delivery } from '../../types/api';

type SortKey = 'date_desc' | 'date_asc' | 'qty_desc' | 'balance_desc';
type StatusFilter = 'all' | 'unreported' | 'partial' | 'closed';

function deliveryStatus(d: Delivery): { label: string; tone: 'neutral' | 'warning' | 'success'; resolvedPct: number } {
  const delivered = Number(d.qty_delivered);
  const resolved = Number(d.qty_sold) + Number(d.qty_returned);
  const resolvedPct = delivered > 0 ? Math.round((resolved / delivered) * 100) : 0;
  if (resolved === 0) return { label: 'Not reported', tone: 'neutral', resolvedPct };
  if (Number(d.qty_balance) === 0) return { label: 'Closed', tone: 'success', resolvedPct };
  return { label: 'Partial', tone: 'warning', resolvedPct };
}

export function DeliveriesPage() {
  useEffect(preloadPdf, []);
  const { data: deliveries, isLoading } = useDeliveries();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [sort, setSort] = useState<SortKey>('date_desc');
  const [showForm, setShowForm] = useState(false);
  const [reporting, setReporting] = useState<Delivery | null>(null);
  const { toast } = useToast();
  const deleteDelivery = useDeleteDelivery();

  async function onDelete(d: Delivery) {
    const hasHistory = Number(d.qty_sold) !== 0 || Number(d.qty_returned) !== 0;
    const message = hasHistory
      ? `Delete ${d.fs_number}? It has reported sales/returns — deleting it will also erase that revenue history and reverse the remaining balance from the receivable and warehouse stock. This cannot be undone.`
      : `Delete ${d.fs_number}? This reverses the receivable and returns the stock to the warehouse.`;
    if (!window.confirm(message)) return;
    try {
      await deleteDelivery.mutateAsync(d.id);
      toast(`${d.fs_number} deleted`, 'success');
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'Could not delete delivery', 'error');
    }
  }

  const filtered = useMemo(() => {
    let rows = deliveries ?? [];
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      rows = rows.filter((d) => d.fs_number.toLowerCase().includes(q) || d.supermarket_name?.toLowerCase().includes(q) || d.supermarket_branch?.toLowerCase().includes(q) || d.supermarket_code?.toLowerCase().includes(q));
    }
    if (statusFilter !== 'all') {
      rows = rows.filter((d) => {
        const status = deliveryStatus(d);
        if (statusFilter === 'unreported') return status.label === 'Not reported';
        if (statusFilter === 'partial') return status.label === 'Partial';
        return status.label === 'Closed';
      });
    }
    const sorted = [...rows];
    sorted.sort((a, b) => {
      switch (sort) {
        case 'date_asc': return a.delivery_date.localeCompare(b.delivery_date);
        case 'qty_desc': return Number(b.qty_delivered) - Number(a.qty_delivered);
        case 'balance_desc': return Number(b.qty_balance) - Number(a.qty_balance);
        default: return b.delivery_date.localeCompare(a.delivery_date);
      }
    });
    return sorted;
  }, [deliveries, search, statusFilter, sort]);

  const totals = (deliveries ?? []).reduce(
    (acc, d) => ({
      delivered: acc.delivered + Number(d.qty_delivered),
      sold: acc.sold + Number(d.qty_sold),
      balance: acc.balance + Number(d.qty_balance),
    }),
    { delivered: 0, sold: 0, balance: 0 }
  );

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button variant="primary" onClick={() => setShowForm(true)}>
          <Plus size={15} /> New delivery
        </Button>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
        <MetricCard label="Deliveries" value={fmtN(deliveries?.length ?? 0)} icon={Truck} />
        <MetricCard label="Total delivered" value={`${fmtN(totals.delivered)} KG`} />
        <MetricCard label="Total sold" value={`${fmtN(totals.sold)} KG`} tone="success" />
        <MetricCard label="Unsold balance" value={`${fmtN(totals.balance)} KG`} tone="warning" />
      </div>

      <div className="flex flex-wrap gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-text-tertiary" />
          <Input className="pl-8" placeholder="Search by FS#, supermarket or branch…" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as StatusFilter)} className="w-auto">
          <option value="all">All statuses</option>
          <option value="unreported">Not reported</option>
          <option value="partial">Partial</option>
          <option value="closed">Closed</option>
        </Select>
        <Select value={sort} onChange={(e) => setSort(e.target.value as SortKey)} className="w-auto">
          <option value="date_desc">Newest first</option>
          <option value="date_asc">Oldest first</option>
          <option value="qty_desc">Largest delivery</option>
          <option value="balance_desc">Highest balance</option>
        </Select>
      </div>

      {isLoading ? (
        <Table>
          <Thead><tr><Th>FS#</Th><Th>Supermarket</Th><Th align="right">Delivered</Th><Th>Progress</Th><Th align="right">Balance</Th><Th>Date</Th><Th></Th></tr></Thead>
          <tbody><SkeletonRows rows={6} cols={7} /></tbody>
        </Table>
      ) : !filtered.length ? (
        <EmptyState icon={Truck} title="No deliveries found" action={<Button variant="primary" onClick={() => setShowForm(true)}>New delivery</Button>} />
      ) : (
        <Table>
          <Thead>
            <tr>
              <Th>FS#</Th>
              <Th>Supermarket</Th>
              <Th align="right">Delivered</Th>
              <Th>Progress</Th>
              <Th align="right">Balance</Th>
              <Th>Date</Th>
              <Th align="right"></Th>
            </tr>
          </Thead>
          <tbody>
            {filtered.map((d) => {
              const status = deliveryStatus(d);
              return (
                <Tr key={d.id}>
                  <Td className="font-medium text-[12.5px]">{d.fs_number}</Td>
                  <Td>
                    <Link to={`/supermarkets/${d.supermarket_id}`} className="hover:text-brand-700">{d.supermarket_name}</Link>
                    <div className="text-[12px] text-text-tertiary">{[d.supermarket_branch, d.supermarket_code].filter(Boolean).join(' · ')}</div>
                  </Td>
                  <Td numeric align="right">{fmtN(d.qty_delivered)} KG</Td>
                  <Td className="min-w-[150px]">
                    <div className="flex items-center gap-2">
                      <div className="w-20"><ProgressBar pct={status.resolvedPct} tone={status.tone} /></div>
                      <Badge tone={status.tone}>{status.label}</Badge>
                    </div>
                  </Td>
                  <Td numeric align="right">{fmtN(d.qty_balance)} KG</Td>
                  <Td>{fmtDate(d.delivery_date)}</Td>
                  <Td align="right">
                    <Dropdown
                      trigger={
                        <button aria-label="Actions" className="h-7 w-7 flex items-center justify-center rounded-md text-text-tertiary hover:bg-bg-secondary hover:text-text-primary">
                          <MoreVertical size={15} />
                        </button>
                      }
                    >
                      <DropdownItem onClick={() => setReporting(d)}>
                        <ClipboardList size={14} /> Report sales
                      </DropdownItem>
                      <DropdownItem onClick={() => void openPdf(() => pdfApi.deliveryNote(d.id), toast)}>
                        <FileText size={14} /> Delivery note
                      </DropdownItem>
                      <DropdownItem onClick={() => void openPdf(() => pdfApi.salesReceipt(d.id), toast)}>
                        <Receipt size={14} /> Sales receipt
                      </DropdownItem>
                      <DropdownDivider />
                      <DropdownItem danger onClick={() => onDelete(d)}>
                        <Trash2 size={14} /> Delete
                      </DropdownItem>
                    </Dropdown>
                  </Td>
                </Tr>
              );
            })}
          </tbody>
        </Table>
      )}

      {showForm && <DeliveryFormModal onClose={() => setShowForm(false)} />}
      {reporting && <ReportSalesModal delivery={reporting} onClose={() => setReporting(null)} />}
    </div>
  );
}
