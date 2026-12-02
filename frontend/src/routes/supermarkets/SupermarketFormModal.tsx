import { useState, type FormEvent } from 'react';
import { ContactRound, MapPin, Store, WalletCards } from 'lucide-react';
import { Modal } from '../../components/ui/Modal';
import { Button } from '../../components/ui/Button';
import { FormField, Input, Select, Textarea } from '../../components/ui/Field';
import { useToast } from '../../components/ui/Toast';
import { useCreateSupermarket, useSupermarketGroups, useUpdateSupermarket } from '../../hooks/useSupermarkets';
import { ApiError } from '../../api/client';
import type { Supermarket } from '../../types/api';
import type { SupermarketInput } from '../../api/supermarkets';
import './supermarket-form.css';

export function SupermarketFormModal({ sm, initialName, initialGroupId, onClose, onSaved }: { sm?: Supermarket; initialName?: string; initialGroupId?: string; onClose: () => void; onSaved?: (id: string) => void }) {
  const { toast } = useToast();
  const create = useCreateSupermarket();
  const update = useUpdateSupermarket();
  const groups = useSupermarketGroups();
  const isEdit = !!sm;
  const [creditLimit, setCreditLimit] = useState(String(sm?.credit_limit ?? 20000));
  const [latitude, setLatitude] = useState(sm?.lat == null ? '' : String(sm.lat));
  const [longitude, setLongitude] = useState(sm?.lng == null ? '' : String(sm.lng));
  const [groupId, setGroupId] = useState(sm?.group_id ?? initialGroupId ?? 'new');
  const [form, setForm] = useState<SupermarketInput>({
    name: sm?.name ?? initialName ?? '', branch: sm?.branch ?? '', tin: sm?.tin ?? '',
    contact_name: sm?.contact_name ?? '', phone: sm?.phone ?? '', email: sm?.email ?? '',
    address: sm?.address ?? '', lat: sm?.lat ?? null, lng: sm?.lng ?? null,
    status: sm?.status ?? 'Active', payment_terms: sm?.payment_terms ?? 'Consignment',
  });
  const pending = create.isPending || update.isPending;
  function set<K extends keyof SupermarketInput>(key: K, value: SupermarketInput[K]) { setForm(f => ({ ...f, [key]: value })); }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!form.name.trim() || (initialName && !form.branch?.trim()) || creditLimit.trim() === '' || pending) return;
    const input: SupermarketInput = { ...form, group_id: groupId === 'new' ? null : groupId, name: form.name.trim(), branch: form.branch?.trim(), tin: form.tin?.trim(), contact_name: form.contact_name?.trim(), phone: form.phone?.trim(), email: form.email?.trim(), address: form.address?.trim(), payment_terms: form.payment_terms?.trim() || 'Consignment', credit_limit: Number(creditLimit), lat: latitude === '' ? null : Number(latitude), lng: longitude === '' ? null : Number(longitude) };
    try {
      if (sm) {
        await update.mutateAsync({ id: sm.id, input });
        toast('Outlet updated', 'success');
        onSaved?.(sm.id);
      } else {
        const created = await create.mutateAsync(input);
        toast('Outlet added', 'success');
        onSaved?.(created.id);
      }
      onClose();
    } catch (err) { toast(err instanceof ApiError ? err.message : 'Could not save outlet', 'error'); }
  }

  return <Modal title={isEdit ? 'Edit outlet' : initialName ? 'Add a branch' : 'Add an outlet'} onClose={onClose} size="md">
    <form onSubmit={onSubmit} className="outlet-form">
      <div className="outlet-hero"><div className="outlet-hero-icon"><Store size={21}/></div><div><span>{isEdit ? `OUTLET ${sm.code}` : 'SUPERMARKET NETWORK'}</span><h3>{isEdit ? 'Update your outlet.' : 'Make a new connection.'}</h3><p>{isEdit ? 'Changes apply only to this outlet.' : 'Each branch has its own stock, balance, contact and history.'}</p></div></div>

      <section className="outlet-section"><div className="outlet-heading"><span><Store size={16}/></span><div><h4>Supermarket & branch</h4><p>Select the parent supermarket; each branch keeps its own records.</p></div></div><div className="outlet-grid">
        <FormField label="Supermarket" required hint={groups.isError ? 'Unable to load supermarkets. Try again later.' : 'Choose an existing supermarket or create a new one.'}><Select disabled={groups.isLoading || groups.isError} value={groupId} onChange={e => { const id = e.target.value; setGroupId(id); set('name', id === 'new' ? '' : groups.data?.find(g => g.id === id)?.name ?? ''); }}><option value="new">+ New supermarket</option>{(groups.data ?? []).map(g => <option key={g.id} value={g.id}>{g.name}</option>)}</Select></FormField>
        {groupId === 'new' && <FormField label="New supermarket name" required><Input required autoFocus maxLength={150} placeholder="e.g. Shoa Supermarket" value={form.name} onChange={e => set('name', e.target.value)}/></FormField>}
        <FormField label="Branch" required={!!initialName} hint={initialName ? undefined : 'Optional for a single outlet.'}><Input required={!!initialName} maxLength={150} placeholder="e.g. Bole" value={form.branch} onChange={e => set('branch', e.target.value)}/></FormField>
        <FormField label="TIN"><Input maxLength={30} placeholder="Tax identification number" value={form.tin} onChange={e => set('tin', e.target.value)}/></FormField>
        <FormField label="Outlet status"><Select value={form.status} onChange={e => set('status', e.target.value as 'Active' | 'Inactive')}><option value="Active">Active</option><option value="Inactive">Inactive</option></Select></FormField>
      </div></section>

      <section className="outlet-section"><div className="outlet-heading"><span><ContactRound size={16}/></span><div><h4>Contact details</h4><p>Who should you reach at this branch?</p></div></div><div className="outlet-grid">
        <FormField label="Contact name"><Input maxLength={100} placeholder="Contact person" value={form.contact_name} onChange={e => set('contact_name', e.target.value)}/></FormField>
        <FormField label="Phone"><Input type="tel" maxLength={30} placeholder="e.g. +251…" value={form.phone} onChange={e => set('phone', e.target.value)}/></FormField>
        <div className="outlet-full"><FormField label="Email"><Input type="email" maxLength={120} placeholder="name@example.com" value={form.email} onChange={e => set('email', e.target.value)}/></FormField></div>
      </div></section>

      <section className="outlet-section"><div className="outlet-heading"><span><WalletCards size={16}/></span><div><h4>Credit & payment</h4><p>Keep this outlet’s terms separate from other branches.</p></div></div><div className="outlet-grid">
        <FormField label="Credit limit (ETB)" required hint="Enter 0 if no credit limit is available."><Input type="number" min="0" max="999999999999.99" step="0.01" required value={creditLimit} onChange={e => setCreditLimit(e.target.value)}/></FormField>
        <FormField label="Payment terms" hint="For reference; this does not schedule a reminder."><Input maxLength={50} placeholder="e.g. Consignment or 30 days" value={form.payment_terms} onChange={e => set('payment_terms', e.target.value)}/></FormField>
      </div></section>

      <section className="outlet-section"><div className="outlet-heading"><span><MapPin size={16}/></span><div><h4>Location</h4><p>Optional details for finding this branch.</p></div></div><FormField label="Address"><Textarea rows={2} placeholder="Street, area or landmark" value={form.address} onChange={e => set('address', e.target.value)}/></FormField><div className="outlet-grid">
        <FormField label="Latitude" hint="−90 to 90"><Input type="number" min="-90" max="90" step="any" placeholder="e.g. 9.0300" value={latitude} onChange={e => setLatitude(e.target.value)}/></FormField>
        <FormField label="Longitude" hint="−180 to 180"><Input type="number" min="-180" max="180" step="any" placeholder="e.g. 38.7400" value={longitude} onChange={e => setLongitude(e.target.value)}/></FormField>
      </div></section>
      <div className="outlet-actions"><Button type="button" variant="ghost" onClick={onClose}>Cancel</Button><Button type="submit" variant="primary" loading={pending} disabled={groups.isLoading || groups.isError || !form.name.trim() || (!!initialName && !form.branch?.trim()) || creditLimit.trim() === ''}>{isEdit ? 'Save changes' : 'Add branch'}</Button></div>
    </form>
  </Modal>;
}
