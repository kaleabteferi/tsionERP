import { useState, type FormEvent } from 'react';
import { Modal } from '../../components/ui/Modal';
import { Button } from '../../components/ui/Button';
import { FormField, Input, Select, Textarea } from '../../components/ui/Field';
import { useToast } from '../../components/ui/Toast';
import { useCreateSupermarket, useUpdateSupermarket } from '../../hooks/useSupermarkets';
import { ApiError } from '../../api/client';
import type { Supermarket } from '../../types/api';
import type { SupermarketInput } from '../../api/supermarkets';

export function SupermarketFormModal({ sm, onClose, onSaved }: { sm?: Supermarket; onClose: () => void; onSaved?: (id: string) => void }) {
  const { toast } = useToast();
  const create = useCreateSupermarket();
  const update = useUpdateSupermarket();
  const isEdit = !!sm;

  const [form, setForm] = useState<SupermarketInput>({
    name: sm?.name ?? '',
    branch: sm?.branch ?? '',
    tin: sm?.tin ?? '',
    contact_name: sm?.contact_name ?? '',
    phone: sm?.phone ?? '',
    email: sm?.email ?? '',
    address: sm?.address ?? '',
    lat: sm?.lat ?? undefined,
    lng: sm?.lng ?? undefined,
    credit_limit: sm?.credit_limit ?? 20000,
    status: sm?.status ?? 'Active',
    payment_terms: sm?.payment_terms ?? 'Consignment',
  });

  function set<K extends keyof SupermarketInput>(key: K, value: SupermarketInput[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    try {
      if (isEdit) {
        await update.mutateAsync({ id: sm.id, input: form });
        toast('Supermarket updated', 'success');
        onSaved?.(sm.id);
      } else {
        const created = await create.mutateAsync(form);
        toast('Supermarket added', 'success');
        onSaved?.(created.id);
      }
      onClose();
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'Could not save supermarket', 'error');
    }
  }

  const pending = create.isPending || update.isPending;

  return (
    <Modal title={isEdit ? `Edit ${sm.name}` : 'Add supermarket'} onClose={onClose} size="md">
      <form onSubmit={onSubmit}>
        <div className="grid grid-cols-2 gap-x-3">
          <FormField label="Name" required>
            <Input required autoFocus value={form.name} onChange={(e) => set('name', e.target.value)} />
          </FormField>
          <FormField label="Branch">
            <Input value={form.branch} onChange={(e) => set('branch', e.target.value)} />
          </FormField>
          <FormField label="Contact name">
            <Input value={form.contact_name} onChange={(e) => set('contact_name', e.target.value)} />
          </FormField>
          <FormField label="Phone">
            <Input value={form.phone} onChange={(e) => set('phone', e.target.value)} />
          </FormField>
          <FormField label="Email">
            <Input type="email" value={form.email} onChange={(e) => set('email', e.target.value)} />
          </FormField>
          <FormField label="TIN">
            <Input value={form.tin} onChange={(e) => set('tin', e.target.value)} />
          </FormField>
          <FormField label="Credit limit (ETB)">
            <Input type="number" min="0" step="0.01" value={form.credit_limit} onChange={(e) => set('credit_limit', Number(e.target.value))} />
          </FormField>
          <FormField label="Status">
            <Select value={form.status} onChange={(e) => set('status', e.target.value as 'Active' | 'Inactive')}>
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
            </Select>
          </FormField>
          <FormField label="Latitude">
            <Input type="number" step="any" value={form.lat ?? ''} onChange={(e) => set('lat', e.target.value ? Number(e.target.value) : null)} />
          </FormField>
          <FormField label="Longitude">
            <Input type="number" step="any" value={form.lng ?? ''} onChange={(e) => set('lng', e.target.value ? Number(e.target.value) : null)} />
          </FormField>
        </div>
        <FormField label="Address">
          <Textarea rows={2} value={form.address} onChange={(e) => set('address', e.target.value)} />
        </FormField>
        <div className="flex justify-end gap-2 mt-4">
          <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary" loading={pending}>{isEdit ? 'Save changes' : 'Add supermarket'}</Button>
        </div>
      </form>
    </Modal>
  );
}
