import { Link } from 'react-router-dom';
import { AlertTriangle, Warehouse, TrendingUp, Wallet, Users, Truck, Store } from 'lucide-react';
import { useDashboard } from '../../hooks/useReports';
import { useSupermarkets } from '../../hooks/useSupermarkets';
import { useDeliveries } from '../../hooks/useDeliveries';
import { MetricCard } from '../../components/ui/Card';
import { Skeleton } from '../../components/ui/Skeleton';
import { Table, Thead, Tr, Th, Td } from '../../components/ui/Table';
import { EmptyState } from '../../components/ui/EmptyState';
import { fmtE, fmtN } from '../../lib/money';
import { fmtDate } from '../../lib/dates';
import { creditStatus } from '../../lib/creditStatus';

export function DashboardPage() {
  const { data, isLoading } = useDashboard();
  const { data: supermarkets } = useSupermarkets();
  const { data: deliveries } = useDeliveries();

  const overLimit = (supermarkets ?? []).filter((s) => creditStatus(s.outstanding, s.credit_limit) === 'over');
  const nearLimit = (supermarkets ?? []).filter((s) => creditStatus(s.outstanding, s.credit_limit) === 'near');
  const recentDeliveries = (deliveries ?? []).slice(0, 6);

  if (isLoading || !data) {
    return (
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-20" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {(overLimit.length > 0 || nearLimit.length > 0 || Number(data.warehouse.current_qty) < 200) && (
        <div className="space-y-1.5">
          {overLimit.map((s) => (
            <Link
              key={s.id}
              to={`/supermarkets/${s.id}`}
              className="flex items-center gap-2.5 px-3 py-2.5 rounded-md bg-danger-bg text-danger-text text-[12px] font-medium border border-danger-border/60"
            >
              <AlertTriangle size={15} className="shrink-0" />
              <span>{s.name} exceeded its credit limit</span>
            </Link>
          ))}
          {nearLimit.map((s) => (
            <Link
              key={s.id}
              to={`/supermarkets/${s.id}`}
              className="flex items-center gap-2.5 px-3 py-2.5 rounded-md bg-warning-bg text-warning-text text-[12px] font-medium border border-warning-border/60"
            >
              <AlertTriangle size={15} className="shrink-0" />
              <span>{s.name} is near its credit limit</span>
            </Link>
          ))}
          {Number(data.warehouse.current_qty) < 200 && (
            <div className="flex items-center gap-2.5 px-3 py-2.5 rounded-md bg-warning-bg text-warning-text text-[12px] font-medium border border-warning-border/60">
              <AlertTriangle size={15} className="shrink-0" />
              <span>Low warehouse stock: {fmtN(data.warehouse.current_qty)} KG</span>
            </div>
          )}
        </div>
      )}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
        <MetricCard label="Warehouse stock" value={`${fmtN(data.warehouse.current_qty)} KG`} sub="Available" icon={Warehouse} />
        <MetricCard
          label="Total revenue"
          value={fmtE(data.sales.total_revenue)}
          sub={`${fmtN(data.sales.total_kg)} KG sold`}
          tone="success"
          icon={TrendingUp}
        />
        <MetricCard
          label="Receivables"
          value={fmtE(data.receivables.total)}
          sub={`${data.receivables.over_limit} over limit`}
          tone="danger"
          icon={Wallet}
        />
        <MetricCard label="Near limit" value={data.receivables.near_limit} sub="Supermarkets" tone="warning" icon={Users} />
      </div>

      <div>
        <div className="flex items-center justify-between mb-2">
          <h2 className="text-[13px] font-semibold text-text-primary">Recent deliveries</h2>
          <Link to="/deliveries" className="text-[12px] text-brand-700 font-medium hover:underline">
            View all →
          </Link>
        </div>
        {recentDeliveries.length === 0 ? (
          <EmptyState icon={Truck} title="No deliveries yet" description="Deliveries you create will show up here." />
        ) : (
          <Table>
            <Thead>
              <tr>
                <Th>FS#</Th>
                <Th>Supermarket</Th>
                <Th align="right">Delivered</Th>
                <Th align="right">Balance</Th>
                <Th>Date</Th>
              </tr>
            </Thead>
            <tbody>
              {recentDeliveries.map((d) => (
                <Tr key={d.id}>
                  <Td className="font-mono text-[11px]">{d.fs_number}</Td>
                  <Td>{d.supermarket_name}</Td>
                  <Td numeric align="right">{fmtN(d.qty_delivered)} KG</Td>
                  <Td numeric align="right">{fmtN(d.qty_balance)} KG</Td>
                  <Td>{fmtDate(d.delivery_date)}</Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        )}
      </div>

      <div>
        <h2 className="text-[13px] font-semibold text-text-primary mb-2">Top supermarkets</h2>
        {data.top_supermarkets.length === 0 ? (
          <EmptyState icon={Store} title="No sales yet" />
        ) : (
          <Table>
            <Thead>
              <tr>
                <Th>Supermarket</Th>
                <Th align="right">Sold</Th>
                <Th align="right">Revenue</Th>
              </tr>
            </Thead>
            <tbody>
              {data.top_supermarkets.map((s) => (
                <Tr key={s.id}>
                  <Td>{s.name}</Td>
                  <Td numeric align="right">{fmtN(s.total_sold)} KG</Td>
                  <Td numeric align="right">{fmtE(s.revenue)}</Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        )}
      </div>
    </div>
  );
}
