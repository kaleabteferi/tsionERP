import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Boxes, CircleDollarSign, PackageCheck, Phone, Plus, Store, TrendingUp, Truck, Warehouse } from 'lucide-react';
import { useDashboard } from '../../hooks/useReports';
import { useSupermarkets } from '../../hooks/useSupermarkets';
import { useDeliveries } from '../../hooks/useDeliveries';
import { useInventorySummary } from '../../hooks/useInventory';
import { Skeleton } from '../../components/ui/Skeleton';
import { fmtE, fmtN } from '../../lib/money';
import { fmtDate } from '../../lib/dates';
import { creditStatus } from '../../lib/creditStatus';
import { FollowupCalendar } from './FollowupCalendar';
import './operations.css';

type View = 'attention' | 'stock' | 'payment' | 'all';

export function OperationsDashboard() {
  const dashboard = useDashboard();
  const markets = useSupermarkets();
  const movements = useDeliveries();
  const inventory = useInventorySummary();
  const [view, setView] = useState<View>('attention');
  const [target, setTarget] = useState(100);
  function showView(next: View) {
    setView(next);
    document.getElementById('outlet-watchlist')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  if (dashboard.isLoading || markets.isLoading || movements.isLoading || inventory.isLoading) {
    return <div className="space-y-4"><Skeleton className="h-28" /><div className="grid grid-cols-2 gap-3 xl:grid-cols-4">{[1, 2, 3, 4].map(i => <Skeleton key={i} className="h-36" />)}</div><Skeleton className="h-96" /></div>;
  }
  if (!dashboard.data || !markets.data || !movements.data || !inventory.data) {
    return <div role="alert" className="ops-error"><h1>Couldn't load the overview</h1><p>Check your connection and try again. Your dashboard needs the latest stock, delivery and payment records.</p><button onClick={() => { void dashboard.refetch(); void markets.refetch(); void movements.refetch(); void inventory.refetch(); }}>Try again</button></div>;
  }

  const warehouse = Number(inventory.data.current_qty) || 0;
  const shelves = Number(inventory.data.at_supermarkets) || 0;
  const sold = Number(dashboard.data.sales.total_kg) || 0;
  const rows = markets.data.map(sm => {
    const balance = Number(sm.consignment_stock) || 0;
    const owing = Number(sm.outstanding) || 0;
    const credit = creditStatus(owing, Number(sm.credit_limit));
    const low = sm.status === 'Active' && balance <= 50;
    return { ...sm, balance, owing, credit, low, refill: low ? Math.ceil(Math.max(0, target - balance)) : 0 };
  });
  const low = rows.filter(sm => sm.low);
  const owing = rows.filter(sm => sm.owing > 0).map(sm => ({ ...sm, name: [sm.name, sm.branch || sm.code].join(' — ') })).sort((a, b) => b.owing - a.owing);
  const totalOwing = owing.reduce((sum, sm) => sum + sm.owing, 0);
  const attention = rows.filter(sm => sm.low || sm.credit !== 'good');
  const refill = low.reduce((sum, sm) => sum + sm.refill, 0);
  const visible = rows.filter(sm => view === 'all' || (view === 'attention' && (sm.low || sm.credit !== 'good')) || (view === 'stock' && sm.low) || (view === 'payment' && sm.owing > 0))
    .sort((a, b) => (Number(b.credit === 'over') - Number(a.credit === 'over')) || (Number(b.low) - Number(a.low)) || b.owing - a.owing);
  const performers = dashboard.data.top_supermarkets.filter(sm => Number(sm.total_sold) > 0).slice(0, 5).map(sm => {
    const outlet = rows.find(row => row.id === sm.id);
    return { ...sm, name: outlet ? [sm.name, outlet.branch || outlet.code].join(' — ') : sm.name };
  });
  const stockTotal = Math.max(warehouse, 0) + Math.max(shelves, 0);
  const tabs: { key: View; label: string; count: number }[] = [
    { key: 'attention', label: 'Attention', count: attention.length },
    { key: 'stock', label: 'Low stock', count: low.length },
    { key: 'payment', label: 'Owing', count: owing.length },
    { key: 'all', label: 'All outlets', count: rows.length },
  ];
  const date = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date());

  return <div className="ops">
    <header className="ops-hero">
      <div><div className="ops-date"><span className="ops-date-dot" /> {date} <span className="ops-date-separator">/</span> YOUR BUSINESS OVERVIEW</div><h1>Good to see you<span className="ops-period">.</span></h1><p>Here’s what’s happening with your rice today.</p></div>
      <Link to="/deliveries" className="ops-primary"><Plus size={17} strokeWidth={2.2}/> Manage deliveries</Link>
    </header>

    <div className="ops-section-heading"><div><span className="ops-eyebrow">THE BIG PICTURE</span><h2>Overview <span>at a glance</span></h2></div><span className="ops-live"><span /> Live records</span></div>
    <section className="ops-metrics" aria-label="Business overview">
      <Link to="/inventory" className="ops-metric ops-metric-dark"><div className="ops-metric-top"><span className="ops-icon"><Warehouse size={17}/></span><ArrowUpRight size={17}/></div><p className="ops-metric-label">Warehouse stock</p><div className="ops-metric-value">{fmtN(warehouse)} <small>KG</small></div><div className="ops-metric-foot"><span>Ready to distribute</span><span className="ops-mini-bars" aria-hidden="true"><i/><i/><i/><i/><i/><i/></span></div></Link>
      <button onClick={() => showView('stock')} className="ops-metric ops-metric-lemon"><div className="ops-metric-top"><span className="ops-icon"><PackageCheck size={17}/></span></div><p className="ops-metric-label">Stock to check</p><div className="ops-metric-value">{low.length} <small>outlets</small></div><div className="ops-metric-foot"><span>50 KG or less recorded</span><span className="ops-pill">STOCK</span></div></button>
      <button onClick={() => showView('payment')} className="ops-metric ops-metric-lilac"><div className="ops-metric-top"><span className="ops-icon"><CircleDollarSign size={17}/></span></div><p className="ops-metric-label">Outstanding balance</p><div className="ops-metric-value ops-money">{fmtE(totalOwing)}</div><div className="ops-metric-foot"><span>{owing.length} supermarkets with a balance</span><span className="ops-pill">CREDIT</span></div></button>
      <button onClick={() => showView('attention')} className="ops-metric ops-metric-mint"><div className="ops-metric-top"><span className="ops-icon"><Store size={17}/></span></div><p className="ops-metric-label">Need your attention</p><div className="ops-metric-value">{attention.length} <small>outlets</small></div><div className="ops-metric-foot"><span>Stock or credit to review</span><span className="ops-pill">FOCUS</span></div></button>
    </section>

    <FollowupCalendar />
    <div className="ops-workspace">
      <section className="ops-card ops-watchlist" id="outlet-watchlist">
        <div className="ops-card-heading"><div><span className="ops-eyebrow">YOUR OUTLETS</span><h2>Where to focus<span className="ops-period">.</span></h2><p>Keep the right rice in the right places.</p></div><span className="ops-round-icon"><Store size={19}/></span></div>
        <div className="ops-tabs" aria-label="Filter outlets">{tabs.map(tab => <button key={tab.key} onClick={() => setView(tab.key)} aria-pressed={view === tab.key} className={view === tab.key ? 'is-active' : ''}>{tab.label}<span>{tab.count}</span></button>)}</div>
        <div className="ops-outlets">{visible.length ? visible.map(sm => <div key={sm.id} className="ops-outlet"><div className="ops-avatar">{sm.name.slice(0, 2).toUpperCase()}</div><Link to={`/supermarkets/${sm.id}`} className="ops-outlet-name"><strong>{sm.name}</strong><span>{sm.branch || sm.code}{sm.status !== 'Active' ? ' · Inactive' : ''}</span></Link><div className="ops-outlet-stat"><strong>{fmtN(sm.balance)} <small>KG</small></strong><span>recorded stock</span></div><div className="ops-outlet-stat"><strong>{fmtE(sm.owing)}</strong><span>balance owing</span></div><div className="ops-outlet-status"><span className={`ops-status ${sm.credit === 'over' ? 'ops-status-red' : sm.credit === 'near' || sm.low ? 'ops-status-amber' : 'ops-status-green'}`}>{sm.credit === 'over' ? 'Over limit' : sm.credit === 'near' ? 'Near limit' : sm.low ? 'Check stock' : 'On track'}</span>{sm.low && sm.refill > 0 && <small>Prepare {fmtN(sm.refill)} bags</small>}</div></div>) : <div className="ops-empty">Nothing to show in this view.</div>}</div>
        <div className="ops-note"><span>i</span><p>Stock is based on deliveries and reported sales. Confirm shelf stock with the outlet; unreported sales can make it lower.</p></div>
      </section>
      <aside className="ops-side">
        <section className="ops-plan"><div className="ops-plan-top"><span className="ops-plan-icon"><Boxes size={20}/></span><span>YOUR NEXT RUN</span><span className="ops-plan-spark">✳</span></div><h2>Make room<br/>for the next run.</h2><p>Estimated bags to prepare</p><div className="ops-plan-number">{fmtN(refill)} <small>× 1 KG</small></div><div className="ops-plan-inner"><div><strong>{low.length} outlets</strong><span>with 50 KG or less recorded</span></div><label>Target <span><input type="number" min="0" max="10000" value={target} onChange={e => setTarget(Math.max(0, Math.min(10000, Number(e.target.value) || 0)))} /> KG</span></label></div><p className="ops-plan-note">Planning estimate, not a forecast. {refill > Math.max(warehouse, 0) ? `Recorded warehouse stock is ${fmtN(refill - Math.max(warehouse, 0))} KG short.` : 'Check stock before dispatch.'}</p><Link to="/deliveries" className="ops-plan-link">Plan deliveries <ArrowUpRight size={16}/></Link></section>
        <section className="ops-card ops-stock"><div className="ops-card-heading"><div><span className="ops-eyebrow">STOCK POSITION</span><h2>Where the rice is</h2></div><span className="ops-round-icon"><Warehouse size={18}/></span></div><div className="ops-stock-bar" role="img" aria-label={`Warehouse ${fmtN(warehouse)} KG, at supermarkets ${fmtN(shelves)} KG`}><span style={{width: `${stockTotal ? Math.max(warehouse, 0) / stockTotal * 100 : 0}%`}}/><span style={{width: `${stockTotal ? Math.max(shelves, 0) / stockTotal * 100 : 0}%`}}/></div><div className="ops-stock-legend"><div><span><i/> Warehouse</span><strong>{fmtN(warehouse)} <small>KG</small></strong></div><div><span><i/> At outlets</span><strong>{fmtN(shelves)} <small>KG</small></strong></div></div><div className="ops-stock-sold"><span>Reported sold, all time</span><strong>{fmtN(sold)} KG</strong></div></section>
      </aside>
    </div>

    <div className="ops-bottom-grid">
      <section className="ops-card ops-collections"><div className="ops-card-heading"><div><span className="ops-eyebrow">COLLECTIONS</span><h2>Money to follow up</h2><p>Outstanding balances, largest first.</p></div><Link className="ops-text-link" to="/receivables">Record payment <ArrowUpRight size={15}/></Link></div><div className="ops-collection-list">{owing.slice(0, 5).map(sm => <div key={sm.id} className="ops-collection-row"><div className="ops-collection-icon"><Store size={16}/></div><Link to={`/supermarkets/${sm.id}`} className="ops-outlet-name"><strong>{sm.name}</strong><span>{sm.credit === 'over' ? 'Over credit limit' : sm.credit === 'near' ? 'Near credit limit' : sm.payment_terms || 'Balance outstanding'}</span></Link><strong>{fmtE(sm.owing)}</strong>{sm.phone && <a href={`tel:${sm.phone}`} aria-label={`Call ${sm.name}`} className="ops-call"><Phone size={15}/></a>}</div>)}{!owing.length && <div className="ops-empty">No outstanding balances recorded.</div>}</div><p className="ops-caption">An outstanding balance is not necessarily overdue.</p></section>
      <section className="ops-card ops-performers"><div className="ops-card-heading"><div><span className="ops-eyebrow">PERFORMANCE</span><h2>Best performers</h2><p>All-time reported sales by outlet.</p></div><span className="ops-round-icon"><TrendingUp size={19}/></span></div><div className="ops-rank-list">{performers.map((sm, i) => <Link key={sm.id} to={`/supermarkets/${sm.id}`} className="ops-rank"><span className="ops-rank-number">{String(i + 1).padStart(2, '0')}</span><div><div className="ops-rank-label"><strong>{sm.name}</strong><span>{fmtN(sm.total_sold)} KG</span></div><div className="ops-rank-bar"><span style={{width: `${Number(sm.total_sold) / Number(performers[0].total_sold) * 100}%`}}/></div></div></Link>)}{!performers.length && <div className="ops-empty">Report sales to see your best performing outlets.</div>}</div></section>
    </div>
    <section className="ops-card ops-deliveries"><div className="ops-card-heading"><div><span className="ops-eyebrow">ON THE MOVE</span><h2>Recent deliveries</h2></div><Link to="/deliveries" className="ops-text-link">View all <ArrowUpRight size={15}/></Link></div><div className="ops-delivery-grid">{movements.data.slice(0, 6).map(d => <Link key={d.id} to={`/supermarkets/${d.supermarket_id}`} className="ops-delivery"><span className="ops-delivery-icon"><Truck size={17}/></span><div><strong>{d.supermarket_name}</strong><span>{d.fs_number} · {fmtDate(d.delivery_date)}</span><small>{fmtN(d.qty_balance)} KG recorded remaining</small></div></Link>)}{!movements.data.length && <div className="ops-empty">No deliveries recorded yet.</div>}</div></section>
  </div>;
}
