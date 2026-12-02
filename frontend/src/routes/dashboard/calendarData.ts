import type { Delivery, Payment, Supermarket } from '../../types/api';

export type CalendarKind = 'payment' | 'delivery';
export interface CalendarSuggestion { supermarketId: string; name: string; kind: CalendarKind; reason: string; phone: string | null }
export interface CalendarRecord { id: string; supermarketId: string; name: string; kind: CalendarKind; date: string; value: number; reference: string }
type OpenPlan = { supermarket_id: string; kind: CalendarKind; completed: boolean; scheduled_date: string };
const label = (name: string, branch?: string | null, code?: string | null) => `${name}${branch ? ` — ${branch}` : ''}${code ? ` · ${code}` : ''}`;

// Signals are a current-state review list, never contractual payment due dates.
export function makeSuggestions(markets: Supermarket[], plans: OpenPlan[], today: string): CalendarSuggestion[] {
  return markets.filter(s => s.status === 'Active').flatMap(s => {
    const suggestions: CalendarSuggestion[] = [];
    const hasDuePlan = (kind: CalendarKind) => plans.some(p => !p.completed && p.supermarket_id === s.id && p.kind === kind && p.scheduled_date <= today);
    const name = label(s.name, s.branch, s.code);
    if (s.consignment_stock != null && Number(s.consignment_stock) <= 50 && !hasDuePlan('delivery')) suggestions.push({ supermarketId: s.id, name, kind: 'delivery', reason: `${Number(s.consignment_stock)} KG recorded at outlet`, phone: s.phone });
    if (Number(s.outstanding) > 0 && !hasDuePlan('payment')) suggestions.push({ supermarketId: s.id, name, kind: 'payment', reason: 'Balance outstanding; payment date not known', phone: s.phone });
    return suggestions;
  });
}

export function makeRecords(deliveries: Delivery[], payments: Payment[]): CalendarRecord[] {
  return [
    ...deliveries.map(d => ({ id: `delivery-${d.id}`, supermarketId: d.supermarket_id, name: label(d.supermarket_name || 'Outlet', d.supermarket_branch, d.supermarket_code), kind: 'delivery' as const, date: d.delivery_date.slice(0, 10), value: Number(d.qty_delivered), reference: d.fs_number })),
    ...payments.map(p => ({ id: `payment-${p.id}`, supermarketId: p.supermarket_id, name: label(p.supermarket_name || 'Outlet', p.supermarket_branch, p.supermarket_code), kind: 'payment' as const, date: p.payment_date.slice(0, 10), value: Number(p.amount), reference: p.ref })),
  ].filter(record => /^\d{4}-\d{2}-\d{2}$/.test(record.date));
}
