import { Link } from 'react-router-dom';
import { TrendingUp, Wallet, PiggyBank, Percent, Download, Clock } from 'lucide-react';
import { useDashboard } from '../../hooks/useReports';
import { usePayments } from '../../hooks/usePayments';
import { useDeliveries } from '../../hooks/useDeliveries';
import { MetricCard } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Table, Thead, Tr, Th, Td } from '../../components/ui/Table';
import { Badge } from '../../components/ui/Badge';
import { EmptyState } from '../../components/ui/EmptyState';
import { Skeleton } from '../../components/ui/Skeleton';
import { fmtE, fmtN } from '../../lib/money';
import { fmtDate } from '../../lib/dates';
import { useToast } from '../../components/ui/Toast';
import { downloadExport } from '../../lib/openBlob';

export function ReportsPage() {
  const { toast } = useToast();
  const { data, isLoading } = useDashboard();
  const { data: payments } = usePayments();
  const { data: deliveries } = useDeliveries();

  const totalCollected = (payments ?? []).reduce((sum, p) => sum + Number(p.amount), 0);
  const outstanding = data?.receivables.total ?? 0;
  const collectionRate = totalCollected + Number(outstanding) > 0 ? (totalCollected / (totalCollected + Number(outstanding))) * 100 : 0;

  if (isLoading || !data) {
    return (
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
        {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-20" />)}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
        <MetricCard label="Total revenue" value={fmtE(data.sales.total_revenue)} icon={TrendingUp} tone="success" />
        <MetricCard label="Collected" value={fmtE(totalCollected)} icon={PiggyBank} />
        <MetricCard label="Outstanding" value={fmtE(outstanding)} icon={Wallet} tone="danger" />
        <MetricCard label="Collection rate" value={`${collectionRate.toFixed(0)}%`} icon={Percent} />
      </div>

      <div>
        <h2 className="text-[14.5px] font-semibold text-text-primary tracking-[-0.01em] mb-2">Top supermarkets by sales</h2>
        {!data.top_supermarkets.length ? (
          <EmptyState title="No sales data yet" />
        ) : (
          <div className="space-y-2">
            {data.top_supermarkets.map((s, i) => {
              const maxSold = Number(data.top_supermarkets[0].total_sold) || 1;
              const pct = Math.round((Number(s.total_sold) / maxSold) * 100);
              return (
                <Link key={s.id} to={`/supermarkets/${s.id}`} className="block bg-bg-primary border border-border-tertiary rounded-lg p-3 hover:border-brand-300">
                  <div className="flex items-center justify-between text-[12px] mb-1.5">
                    <span className="font-medium text-text-primary">{i + 1}. {s.name}</span>
                    <span className="text-text-secondary num">{fmtN(s.total_sold)} KG · {fmtE(s.revenue)}</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-bg-tertiary overflow-hidden">
                    <div className="h-full rounded-full bg-brand-600" style={{ width: `${pct}%` }} />
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>

      <div>
        <h2 className="text-[14.5px] font-semibold text-text-primary tracking-[-0.01em] mb-2 flex items-center gap-1.5">
          <Clock size={14} /> Dormant supermarkets <span className="text-text-tertiary font-normal">(no delivery in 30+ days)</span>
        </h2>
        {!data.dormant_supermarkets.length ? (
          <EmptyState title="No dormant supermarkets" description="Every active supermarket has had a recent delivery." />
        ) : (
          <Table>
            <Thead><tr><Th>Supermarket</Th><Th>Last delivery</Th><Th align="right">Days since</Th></tr></Thead>
            <tbody>
              {data.dormant_supermarkets.map((s) => (
                <Tr key={s.id}>
                  <Td><Link to={`/supermarkets/${s.id}`} className="hover:text-brand-700 font-medium">{s.name}</Link></Td>
                  <Td>{s.last_delivery ? fmtDate(s.last_delivery) : 'Never'}</Td>
                  <Td numeric align="right">{s.days_since !== null ? `${fmtN(s.days_since)} days` : '—'}</Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        )}
      </div>

      <div>
        <div className="flex items-center justify-between mb-2">
          <h2 className="text-[14.5px] font-semibold text-text-primary tracking-[-0.01em]">Delivery performance</h2>
          <Button size="sm" onClick={() => void downloadExport('/export/deliveries', toast)}><Download size={13} /> Export</Button>
        </div>
        {!deliveries?.length ? (
          <EmptyState title="No deliveries yet" />
        ) : (
          <Table>
            <Thead><tr><Th>FS#</Th><Th>Supermarket</Th><Th align="right">Delivered</Th><Th align="right">Sold</Th><Th align="right">Sale rate</Th></tr></Thead>
            <tbody>
              {deliveries.slice(0, 20).map((d) => {
                const rate = Number(d.qty_delivered) > 0 ? Math.round((Number(d.qty_sold) / Number(d.qty_delivered)) * 100) : 0;
                return (
                  <Tr key={d.id}>
                    <Td className="font-medium text-[12.5px]">{d.fs_number}</Td>
                    <Td>{d.supermarket_name}</Td>
                    <Td numeric align="right">{fmtN(d.qty_delivered)} KG</Td>
                    <Td numeric align="right">{fmtN(d.qty_sold)} KG</Td>
                    <Td align="right"><Badge tone={rate >= 80 ? 'success' : rate >= 40 ? 'warning' : 'danger'}>{rate}%</Badge></Td>
                  </Tr>
                );
              })}
            </tbody>
          </Table>
        )}
      </div>
    </div>
  );
}
