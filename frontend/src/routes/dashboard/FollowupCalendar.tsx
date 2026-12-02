import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarDays, Check, ChevronLeft, ChevronRight, Clock3, Pencil, Phone, Plus, Truck, Wallet } from 'lucide-react';
import { Link } from 'react-router-dom';
import { api, ApiError } from '../../api/client';
import { useSupermarkets } from '../../hooks/useSupermarkets';
import { useDeliveries } from '../../hooks/useDeliveries';
import { usePayments } from '../../hooks/usePayments';
import { Modal } from '../../components/ui/Modal';
import { Button } from '../../components/ui/Button';
import { FormField, Input, Select, Textarea } from '../../components/ui/Field';
import { useToast } from '../../components/ui/Toast';
import { todayEAT } from '../../lib/dates';
import { fmtE, fmtN } from '../../lib/money';
import { makeRecords, makeSuggestions, type CalendarKind } from './calendarData';
import './followup-calendar.css';

interface Followup { id: string; supermarket_id: string; supermarket_name: string; supermarket_branch: string | null; supermarket_code: string; supermarket_phone: string | null; kind: CalendarKind; scheduled_date: string; notes: string; completed: boolean }
type FollowupInput = Pick<Followup, 'supermarket_id' | 'kind' | 'scheduled_date' | 'notes'>;
const queryKey = ['followups'] as const;
const dayName = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const dayLabel = (date: string) => new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${date}T12:00:00Z`));

function FollowupForm({ date, item, initialKind, initialSupermarketId, onClose }: { date: string; item?: Followup; initialKind?: CalendarKind; initialSupermarketId?: string; onClose: () => void }) {
  const { data: supermarkets, isLoading, isError } = useSupermarkets();
  const qc = useQueryClient();
  const { toast } = useToast();
  const [form, setForm] = useState<FollowupInput>({ supermarket_id: item?.supermarket_id ?? initialSupermarketId ?? '', kind: item?.kind ?? initialKind ?? 'payment', scheduled_date: item?.scheduled_date ?? date, notes: item?.notes ?? '' });
  const save = useMutation({ mutationFn: (value: FollowupInput) => item ? api.patch(`/followups/${item.id}`, { ...value, completed: item.completed }) : api.post('/followups', value), onSuccess: () => qc.invalidateQueries({ queryKey }) });
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!form.supermarket_id || save.isPending) return;
    try { await save.mutateAsync(form); toast(item ? 'Follow-up updated' : 'Follow-up scheduled', 'success'); onClose(); }
    catch (err) { toast(err instanceof ApiError ? err.message : 'Could not save follow-up', 'error'); }
  }
  return <Modal title={item ? 'Edit follow-up' : 'Schedule a follow-up'} onClose={onClose} size="sm"><form onSubmit={submit}>
    <p className="fc-form-intro">Choose an agreed follow-up date. This won’t record a payment or delivery.</p>
    <FormField label="Action" required><Select value={form.kind} onChange={e => setForm(f => ({ ...f, kind: e.target.value as CalendarKind }))}><option value="payment">Ask about payment</option><option value="delivery">Plan a delivery</option></Select></FormField>
    <FormField label="Supermarket / branch" required><Select required value={form.supermarket_id} onChange={e => setForm(f => ({ ...f, supermarket_id: e.target.value }))}><option value="">{isLoading ? 'Loading outlets…' : isError ? 'Unable to load outlets' : 'Select an outlet…'}</option>{(supermarkets ?? []).filter(s => s.status === 'Active' || s.id === item?.supermarket_id).map(s => <option key={s.id} value={s.id}>{s.name}{s.branch ? ` — ${s.branch}` : ''} ({s.code}){s.status !== 'Active' ? ' · Inactive' : ''}</option>)}</Select></FormField>
    <FormField label="Follow-up date" required><Input required type="date" value={form.scheduled_date} onChange={e => setForm(f => ({ ...f, scheduled_date: e.target.value }))}/></FormField>
    <FormField label="Notes" hint="Optional"><Textarea rows={3} maxLength={1000} placeholder="For example, who to call or the agreed date" value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))}/></FormField>
    <div className="fc-form-actions"><Button type="button" variant="ghost" onClick={onClose}>Cancel</Button><Button type="submit" variant="primary" loading={save.isPending} disabled={!form.supermarket_id || !form.scheduled_date}>Save follow-up</Button></div>
  </form></Modal>;
}

export function FollowupCalendar() {
  const today = todayEAT();
  const [selected, setSelected] = useState(today);
  const [month, setMonth] = useState(today.slice(0, 7));
  const [form, setForm] = useState<{ item?: Followup; kind?: CalendarKind; supermarketId?: string } | null>(null);
  const qc = useQueryClient();
  const { toast } = useToast();
  const followups = useQuery({ queryKey, queryFn: () => api.get<Followup[]>('/followups') });
  const markets = useSupermarkets({ status: 'Active' });
  const deliveries = useDeliveries();
  const payments = usePayments();
  const toggle = useMutation({ mutationFn: (item: Followup) => api.patch(`/followups/${item.id}`, { supermarket_id: item.supermarket_id, kind: item.kind, scheduled_date: item.scheduled_date, notes: item.notes, completed: !item.completed }), onSuccess: () => qc.invalidateQueries({ queryKey }), onError: () => toast('Could not update follow-up', 'error') });
  const items = followups.data ?? [];
  const suggestions = makeSuggestions(markets.data ?? [], items, today);
  const records = makeRecords(deliveries.data ?? [], payments.data ?? []);
  const due = items.filter(i => !i.completed && i.scheduled_date <= today);
  const upcoming = items.filter(i => !i.completed && i.scheduled_date > today);
  const selectedItems = items.filter(i => i.scheduled_date === selected);
  const selectedRecords = records.filter(i => i.date === selected);
  const selectedSuggestions = selected === today ? suggestions : [];
  const loading = followups.isLoading || markets.isLoading || deliveries.isLoading || payments.isLoading;
  const hasError = followups.isError || markets.isError || deliveries.isError || payments.isError;
  const [year, monthNumber] = month.split('-').map(Number);
  const first = new Date(Date.UTC(year, monthNumber - 1, 1));
  const offset = (first.getUTCDay() + 6) % 7;
  const days = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
  const monthTitle = new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(first);
  const moveMonth = (delta: number) => { const d = new Date(Date.UTC(year, monthNumber - 1 + delta, 1)); const next = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`; setMonth(next); setSelected(`${next}-01`); };
  const selectedCount = selectedItems.length + selectedRecords.length + selectedSuggestions.length;

  return <section className="fc-card" aria-label="Delivery and payment follow-up calendar">
    <div className="fc-header"><div><span className="fc-eyebrow">YOUR FOLLOW-UP CALENDAR</span><h2>Your business, by day<span>.</span></h2><p>Automatic checks, recorded activity and your scheduled plans.</p></div><button type="button" className="fc-add" onClick={() => setForm({})}><Plus size={16}/> Schedule</button></div>
    {hasError ? <div className="fc-error" role="alert">Couldn’t load all calendar information. <button onClick={() => { void followups.refetch(); void markets.refetch(); void deliveries.refetch(); void payments.refetch(); }}>Try again</button></div> : <div className="fc-layout">
      <div className="fc-calendar"><div className="fc-month"><strong>{monthTitle}</strong><div><button type="button" aria-label="Previous month" onClick={() => moveMonth(-1)}><ChevronLeft size={17}/></button><button type="button" aria-label="Next month" onClick={() => moveMonth(1)}><ChevronRight size={17}/></button></div></div><div className="fc-grid">{dayName.map(day => <span className="fc-weekday" key={day}>{day}</span>)}{Array.from({ length: offset }, (_, i) => <span key={`blank-${i}`} />)}{Array.from({ length: days }, (_, i) => {
        const date = `${month}-${String(i + 1).padStart(2, '0')}`;
        const dayItems = items.filter(v => v.scheduled_date === date && !v.completed);
        const dayRecords = records.filter(v => v.date === date);
        const checks = date === today ? suggestions : [];
        const count = dayItems.length + dayRecords.length + checks.length;
        return <button key={date} type="button" aria-label={`${dayLabel(date)}, ${count} calendar items`} aria-pressed={selected === date} onClick={() => setSelected(date)} className={`fc-day ${selected === date ? 'is-selected' : ''} ${today === date ? 'is-today' : ''}`}><span>{i + 1}</span><span className="fc-dots">{[...dayItems, ...dayRecords, ...checks].some(x => x.kind === 'payment') && <i className="payment"/>}{[...dayItems, ...dayRecords, ...checks].some(x => x.kind === 'delivery') && <i className="delivery"/>}</span></button>;
      })}</div><div className="fc-legend"><span><i className="payment"/> Payment</span><span><i className="delivery"/> Delivery</span><button type="button" onClick={() => { setSelected(today); setMonth(today.slice(0, 7)); }}>Today</button></div></div>
      <div className="fc-agenda"><div className="fc-agenda-top"><div><span>SELECTED DAY</span><h3>{dayLabel(selected)}</h3></div><span className="fc-count">{selectedCount} {selectedCount === 1 ? 'item' : 'items'}</span></div>
        {loading ? <p className="fc-empty">Loading calendar…</p> : selectedCount === 0 ? <p className="fc-empty">No recorded activity or scheduled plans for this day.</p> : <div className="fc-list">
          {selectedSuggestions.map(item => <div className="fc-item fc-item-auto" key={`suggestion-${item.supermarketId}-${item.kind}`}><span className={`fc-item-icon ${item.kind}`}>{item.kind === 'payment' ? <Wallet size={16}/> : <Truck size={16}/>}</span><div className="fc-item-copy"><strong>{item.kind === 'payment' ? 'Check payment balance' : 'Check stock / plan delivery'}</strong><Link to={`/supermarkets/${item.supermarketId}`}>{item.name}</Link><p>{item.reason}</p><small>Automatic check · review today</small></div><div className="fc-item-actions">{item.phone && <a href={`tel:${item.phone}`} aria-label={`Call ${item.name}`}><Phone size={15}/></a>}<button type="button" onClick={() => setForm({ kind: item.kind, supermarketId: item.supermarketId })} aria-label={`Schedule ${item.name}`}><Plus size={15}/></button></div></div>)}
          {selectedItems.map(item => <div className={`fc-item ${item.completed ? 'is-complete' : ''}`} key={item.id}><span className={`fc-item-icon ${item.kind}`}>{item.kind === 'payment' ? <Wallet size={16}/> : <Truck size={16}/>}</span><div className="fc-item-copy"><strong>{item.kind === 'payment' ? 'Ask about payment' : 'Plan delivery'}</strong><Link to={`/supermarkets/${item.supermarket_id}`}>{item.supermarket_name}{item.supermarket_branch ? ` — ${item.supermarket_branch}` : ''} · {item.supermarket_code}</Link>{item.notes && <p>{item.notes}</p>}<small>{item.completed ? 'Completed · scheduled plan' : 'Scheduled plan'}</small></div><div className="fc-item-actions">{item.supermarket_phone && item.kind === 'payment' && <a href={`tel:${item.supermarket_phone}`} aria-label={`Call ${item.supermarket_name}`}><Phone size={15}/></a>}<button type="button" onClick={() => setForm({ item })} aria-label="Edit follow-up"><Pencil size={15}/></button><button type="button" onClick={() => toggle.mutate(item)} disabled={toggle.isPending} aria-label={item.completed ? 'Reopen follow-up' : 'Mark follow-up complete'}><Check size={15}/></button></div></div>)}
          {selectedRecords.map(item => <div className="fc-item fc-item-record" key={item.id}><span className={`fc-item-icon ${item.kind}`}>{item.kind === 'payment' ? <Wallet size={16}/> : <Truck size={16}/>}</span><div className="fc-item-copy"><strong>{item.kind === 'payment' ? 'Payment recorded' : 'Delivery recorded'}</strong><Link to={`/supermarkets/${item.supermarketId}`}>{item.name}</Link><p>{item.reference} · {item.kind === 'payment' ? fmtE(item.value) : `${fmtN(item.value)} KG`}</p><small>Recorded activity</small></div></div>)}
        </div>}
        <div className="fc-due"><Clock3 size={16}/><div><strong>{due.length ? `${due.length} scheduled follow-up${due.length === 1 ? '' : 's'} due or past date` : 'No scheduled follow-ups due today'}</strong><span>Automatic checks above are not agreed deadlines.</span></div></div>
        {(due.length > 0 || upcoming.length > 0) && <div className="fc-due-list">{[...due, ...upcoming].slice(0, 5).map(item => <button type="button" key={item.id} onClick={() => { setSelected(item.scheduled_date); setMonth(item.scheduled_date.slice(0, 7)); }}><span>{dayLabel(item.scheduled_date)} · {item.kind === 'payment' ? 'Payment' : 'Delivery'}</span><strong>{item.supermarket_name}{item.supermarket_branch ? ` — ${item.supermarket_branch}` : ''} · {item.supermarket_code}</strong></button>)}{due.length + upcoming.length > 5 && <p>Showing 5 of {due.length + upcoming.length} open plans; use the calendar to view the rest.</p>}</div>}
      </div>
    </div>}
    <div className="fc-footer"><CalendarDays size={15}/> Automatically checks active outlets with 50 KG or less recorded or an outstanding balance. Actual stock may differ; a balance isn’t necessarily due today.</div>
    {form && <FollowupForm date={selected} item={form.item} initialKind={form.kind} initialSupermarketId={form.supermarketId} onClose={() => setForm(null)}/>}
  </section>;
}
