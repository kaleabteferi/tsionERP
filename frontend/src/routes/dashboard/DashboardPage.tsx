import { Link } from 'react-router-dom';
import { AlertTriangle, Truck, Store, ChevronRight } from 'lucide-react';
import { useDashboard } from '../../hooks/useReports';
import { useSupermarkets } from '../../hooks/useSupermarkets';
import { useDeliveries } from '../../hooks/useDeliveries';
import { useInventorySummary } from '../../hooks/useInventory';
import { MetricCard, SectionHeader } from '../../components/ui/Card';
import { Skeleton } from '../../components/ui/Skeleton';
import { Table, Thead, Tr, Th, Td } from '../../components/ui/Table';
import { EmptyState } from '../../components/ui/EmptyState';
import { fmtE, fmtN } from '../../lib/money';
import { fmtDate } from '../../lib/dates';
import { creditStatus } from '../../lib/creditStatus';

const LOW_STOCK_KG = 200;

// Where every kilo received has gone: still in the warehouse, on
// supermarket shelves on consignment, or sold. The one picture an owner
// checks first each morning.
function RiceFlow({ warehouse, shelves, sold }: { warehouse: number; shelves: number; sold: number }) {
  const total = Math.max(warehouse + shelves + sold, 1);
  const parts = [
    { key: 'warehouse', label: 'In the warehouse', value: warehouse, bar: 'bg-brand-700', dot: 'bg-brand-700' },
    { key: 'shelves', label: 'On supermarket shelves', value: shelves, bar: 'bg-grain-500', dot: 'bg-grain-500' },
    { key: 'sold', label: 'Sold', value: sold, bar: 'bg-brand-200', dot: 'bg-brand-200' },
  ];

  return (
    <section className="bg-bg-primary border border-border-tertiary rounded-lg p-5 md:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <h2 className="text-[14.5px] font-semibold text-text-primary">Where the rice is</h2>
        <span className="text-[12.5px] text-text-tertiary num">{fmtN(total)} KG accounted for</span>
      </div>

      <div className="mt-5 flex h-4 w-full overflow-hidden rounded-full bg-bg-tertiary" role="img"
        aria-label={parts.map((p) => `${p.label}: ${fmtN(p.value)} KG`).join(', ')}>
        {parts.map((p) =>
          p.value > 0 ? (
            <div key={p.key} className={`${p.bar} h-full transition-[width] duration-700 first:rounded-l-full last:rounded-r-full`}
              style={{ width: `${(p.value / total) * 100}%` }} />
          ) : null
        )}
      </div>

      <div className="mt-5 grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-6">
        {parts.map((p) => (
          <div key={p.key} className="flex sm:block items-baseline justify-between gap-3">
            <div className="flex items-center gap-2 text-[12.5px] text-text-secondary">
              <span className={`h-2.5 w-2.5 rounded-[3px] ${p.dot}`} aria-hidden="true" />
              {p.label}
            </div>
            <div className="sm:mt-1.5 flex items-baseline gap-2">
              <span className="text-[30px] md:text-[34px] leading-none font-semibold tracking-[-0.03em] text-text-primary">
                {fmtN(Math.round(p.value))}
              </span>
              <span className="text-[13px] text-text-tertiary">KG</span>
              <span className="text-[12px] text-text-tertiary num">{Math.round((p.value / total) * 100)}%</span>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function Alert({ tone, to, children }: { tone: 'danger' | 'warning'; to?: string; children: React.ReactNode }) {
  const cls = `flex items-center gap-2.5 px-3.5 py-2.5 rounded-md text-[13px] ${
    tone === 'danger' ? 'bg-danger-bg text-danger-text' : 'bg-warning-bg text-warning-text'
  }`;
  const body = (
    <>
      <AlertTriangle size={15} className="shrink-0" />
      <span className="flex-1">{children}</span>
      {to && <ChevronRight size={15} className="shrink-0 opacity-60" />}
    </>
  );
  return to ? <Link to={to} className={`${cls} hover:brightness-[0.98]`}>{body}</Link> : <div className={cls}>{body}</div>;
}

export function DashboardPage() {
  const { data, isLoading } = useDashboard();
  const { data: stock } = useInventorySummary();
  const { data: supermarkets } = useSupermarkets();
  const { data: deliveries } = useDeliveries();

  const overLimit = (supermarkets ?? []).filter((s) => creditStatus(s.outstanding, s.credit_limit) === 'over');
  const nearLimit = (supermarkets ?? []).filter((s) => creditStatus(s.outstanding, s.credit_limit) === 'near');
  const recentDeliveries = (deliveries ?? []).slice(0, 6);

  if (isLoading || !data) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-[188px]" />
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-[92px]" />)}
        </div>
      </div>
    );
  }

  const warehouseKg = Number(stock?.current_qty ?? data.warehouse.current_qty) || 0;
  const shelvesKg = Number(stock?.at_supermarkets) || 0;
  const soldKg = Math.max(0, (Number(stock?.total_distributed) || 0) - shelvesKg - (Number(stock?.total_returned) || 0));
  const lowStock = warehouseKg < LOW_STOCK_KG;

  return (
    <div className="space-y-6">
      {(overLimit.length > 0 || nearLimit.length > 0 || lowStock) && (
        <div className="space-y-2">
          {overLimit.map((s) => (
            <Alert key={s.id} tone="danger" to={`/supermarkets/${s.id}`}>
              <strong className="font-semibold">{s.name}</strong> is over its credit limit by {fmtE(Number(s.outstanding) - Number(s.credit_limit))}
            </Alert>
          ))}
          {nearLimit.map((s) => (
            <Alert key={s.id} tone="warning" to={`/supermarkets/${s.id}`}>
              <strong className="font-semibold">{s.name}</strong> has used over 80% of its credit limit
            </Alert>
          ))}
          {lowStock && (
            <Alert tone="warning" to="/inventory">
              Warehouse stock is low: {fmtN(warehouseKg)} KG left
            </Alert>
          )}
        </div>
      )}

      <RiceFlow warehouse={warehouseKg} shelves={shelvesKg} sold={soldKg} />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <MetricCard label="Revenue from sales reports" value={fmtE(data.sales.total_revenue)} sub={`${fmtN(data.sales.total_kg)} KG reported sold`} tone="success" />
        <MetricCard label="Owed by supermarkets" value={fmtE(data.receivables.total)} sub="Outstanding receivables" />
        <MetricCard label="Over credit limit" value={data.receivables.over_limit} sub="Supermarkets" tone={Number(data.receivables.over_limit) > 0 ? 'danger' : 'neutral'} />
        <MetricCard label="Near credit limit" value={data.receivables.near_limit} sub="Supermarkets above 80%" tone={Number(data.receivables.near_limit) > 0 ? 'warning' : 'neutral'} />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[1.4fr_1fr] gap-6">
        <section>
          <SectionHeader
            title="Recent deliveries"
            action={<Link to="/deliveries" className="text-[12.5px] text-brand-700 font-medium hover:underline">All deliveries</Link>}
          />
          {recentDeliveries.length === 0 ? (
            <EmptyState icon={Truck} title="No deliveries yet" description="Record a delivery and it will appear here." />
          ) : (
            <Table>
              <Thead>
                <tr>
                  <Th>FS no.</Th>
                  <Th>Supermarket</Th>
                  <Th align="right">Delivered</Th>
                  <Th align="right">On shelf</Th>
                  <Th>Date</Th>
                </tr>
              </Thead>
              <tbody>
                {recentDeliveries.map((d) => (
                  <Tr key={d.id}>
                    <Td className="font-medium">{d.fs_number}</Td>
                    <Td>{d.supermarket_name}</Td>
                    <Td numeric align="right">{fmtN(d.qty_delivered)} KG</Td>
                    <Td numeric align="right">{fmtN(d.qty_balance)} KG</Td>
                    <Td className="text-text-secondary">{fmtDate(d.delivery_date)}</Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
          )}
        </section>

        <section>
          <SectionHeader title="Top supermarkets" sub="By quantity sold" />
          {data.top_supermarkets.length === 0 ? (
            <EmptyState icon={Store} title="No sales reported yet" description="Report sales on a delivery to see your best outlets." />
          ) : (
            <div className="rounded-lg border border-border-tertiary bg-bg-primary divide-y divide-border-tertiary">
              {(() => {
                const max = Math.max(...data.top_supermarkets.map((s) => Number(s.total_sold) || 0), 1);
                return data.top_supermarkets.map((s, i) => (
                  <Link key={s.id} to={`/supermarkets/${s.id}`} className="block px-4 py-3 hover:bg-brand-50/60">
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="text-[13px] text-text-primary truncate">
                        <span className="text-text-tertiary num mr-2">{i + 1}</span>
                        {s.name}
                      </span>
                      <span className="text-[13px] font-medium num shrink-0">{fmtN(s.total_sold)} KG</span>
                    </div>
                    <div className="mt-2 flex items-center gap-3">
                      <div className="h-1.5 flex-1 rounded-full bg-bg-tertiary overflow-hidden">
                        <div className="h-full rounded-full bg-grain-500" style={{ width: `${((Number(s.total_sold) || 0) / max) * 100}%` }} />
                      </div>
                      <span className="text-[12px] text-text-tertiary num w-28 text-right">{fmtE(s.revenue)}</span>
                    </div>
                  </Link>
                ));
              })()}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
