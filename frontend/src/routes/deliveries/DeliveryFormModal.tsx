import { useMemo, useState, type FormEvent } from 'react';
import { CalendarDays, Check, MapPin, Package, Search, Store, Truck, Warehouse } from 'lucide-react';
import { Modal } from '../../components/ui/Modal';
import { Button } from '../../components/ui/Button';
import { FormField, Input, Textarea } from '../../components/ui/Field';
import { useToast } from '../../components/ui/Toast';
import { useCreateDelivery } from '../../hooks/useDeliveries';
import { useSupermarkets } from '../../hooks/useSupermarkets';
import { useCurrentPrice, useInventorySummary } from '../../hooks/useInventory';
import { ApiError } from '../../api/client';
import { todayEAT } from '../../lib/dates';
import { fmtE, fmtN } from '../../lib/money';
import './delivery-form.css';

export function DeliveryFormModal({ onClose, defaultSupermarketId }: { onClose: () => void; defaultSupermarketId?: string }) {
  const { toast } = useToast();
  const supermarkets = useSupermarkets({ status: 'Active' });
  const { data: stock } = useInventorySummary();
  const { data: price } = useCurrentPrice();
  const createDelivery = useCreateDelivery();
  const [supermarketId, setSupermarketId] = useState(defaultSupermarketId ?? '');
  const [search, setSearch] = useState('');
  const [qty, setQty] = useState('');
  const [date, setDate] = useState(todayEAT());
  const [driver, setDriver] = useState('');
  const [notes, setNotes] = useState('');

  const selected = supermarkets.data?.find(s => s.id === supermarketId);
  const options = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    return [...(supermarkets.data ?? [])].filter(s => [s.name, s.branch, s.code, s.address].some(v => v?.toLocaleLowerCase().includes(query)))
      .sort((a, b) => a.name.localeCompare(b.name) || (a.branch ?? '').localeCompare(b.branch ?? '') || a.code.localeCompare(b.code));
  }, [supermarkets.data, search]);
  const available = stock ? Number(stock.current_qty) : undefined;
  const quantity = Number(qty);
  const exceedsStock = available !== undefined && quantity > available;
  const estimatedValue = price && quantity > 0 ? Number(price.price_per_kg) * quantity : undefined;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!selected || !Number.isFinite(quantity) || quantity <= 0 || exceedsStock || createDelivery.isPending) return;
    try {
      await createDelivery.mutateAsync({ supermarket_id: selected.id, qty_delivered: quantity, delivery_date: date, driver: driver.trim() || undefined, notes: notes.trim() || undefined });
      toast(`Delivery created for ${selected.name}${selected.branch ? ` — ${selected.branch}` : ''}`, 'success');
      onClose();
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'Could not create delivery', 'error');
    }
  }

  return <Modal title="New delivery" onClose={onClose} size="md">
    <form onSubmit={onSubmit} className="delivery-form">
      <div className="delivery-intro"><span className="delivery-intro-icon"><Truck size={20}/></span><div><p className="delivery-kicker">OUTBOUND DELIVERY</p><h3>Let’s get rice moving.</h3><p>Choose the exact outlet and prepare its delivery.</p></div></div>

      <div className="delivery-section-title"><div><span>01</span><h4>Choose an outlet</h4></div><p>Each branch has its own stock and balance.</p></div>
      <label className="delivery-search"><Search size={17}/><span className="sr-only">Search supermarkets and branches</span><input type="search" value={search} onChange={e => setSearch(e.target.value)} placeholder="Search name, branch, code or address" autoFocus /></label>
      <fieldset className="delivery-options" aria-label="Select supermarket branch">
        {supermarkets.isLoading && <p className="delivery-empty">Loading outlets…</p>}
        {supermarkets.isError && <p className="delivery-empty" role="alert">Couldn’t load outlets. <button type="button" onClick={() => void supermarkets.refetch()}>Try again</button></p>}
        {!supermarkets.isLoading && !supermarkets.isError && options.length === 0 && <p className="delivery-empty">{search ? 'No matching outlets. Try another search.' : 'No active outlets yet. Add a supermarket branch first.'}</p>}
        {options.map(s => <label className={`delivery-option ${supermarketId === s.id ? 'is-selected' : ''}`} key={s.id}>
          <input type="radio" name="outlet" value={s.id} checked={supermarketId === s.id} onChange={() => setSupermarketId(s.id)} />
          <span className="delivery-option-icon"><Store size={17}/></span><span className="delivery-option-copy"><strong>{s.name}</strong><span>{s.branch || 'No branch specified'} <span className="delivery-code">· {s.code}</span></span>{s.address && <small><MapPin size={12}/> {s.address}</small>}</span><span className="delivery-option-check" aria-hidden="true">{supermarketId === s.id && <Check size={14}/>}</span>
        </label>)}
      </fieldset>
      {selected && <div className="delivery-selected"><Check size={15}/><span>Delivering to <strong>{selected.name}{selected.branch ? ` — ${selected.branch}` : ''}</strong> <span>({selected.code})</span></span></div>}
      {supermarketId && !selected && !supermarkets.isLoading && <p className="delivery-error" role="alert">This outlet is no longer available. Choose an active outlet.</p>}

      <div className="delivery-section-title delivery-details-title"><div><span>02</span><h4>Delivery details</h4></div><p>Enter the quantity and delivery information.</p></div>
      <div className="delivery-fields"><div><FormField label="Quantity (KG)" required error={exceedsStock ? `Only ${fmtN(available)} KG available in the warehouse.` : undefined}><Input type="number" min="0.01" step="0.01" required placeholder="e.g. 100" value={qty} onChange={e => setQty(e.target.value)} /></FormField></div><div><FormField label="Delivery date" required><Input type="date" required value={date} onChange={e => setDate(e.target.value)} /></FormField></div><div className="delivery-full"><FormField label="Driver" hint="Optional"><Input placeholder="Driver’s name" value={driver} onChange={e => setDriver(e.target.value)} /></FormField></div><div className="delivery-full"><FormField label="Delivery notes" hint="Optional"><Textarea rows={2} placeholder="Any instructions for this delivery" value={notes} onChange={e => setNotes(e.target.value)} /></FormField></div></div>
      <div className="delivery-summary"><div><Warehouse size={16}/><span>Warehouse available</span><strong>{available === undefined ? 'Unavailable' : `${fmtN(available)} KG`}</strong></div><div><Package size={16}/><span>Delivery quantity</span><strong>{quantity > 0 ? `${fmtN(quantity)} KG` : '—'}</strong></div><div><CalendarDays size={16}/><span>Estimated credit added</span><strong>{estimatedValue === undefined ? '—' : fmtE(estimatedValue)}</strong></div><p>Creating a delivery deducts warehouse stock and adds its value to this outlet’s outstanding balance.</p></div>
      <div className="delivery-actions"><Button type="button" variant="ghost" onClick={onClose}>Cancel</Button><Button type="submit" variant="primary" loading={createDelivery.isPending} disabled={!selected || !qty || quantity <= 0 || exceedsStock}>Create delivery</Button></div>
    </form>
  </Modal>;
}
