import { useMemo, useState } from 'react';
import { Building2, Keyboard, Sparkles } from 'lucide-react';
import { useSupermarkets } from '../../hooks/useSupermarkets';
import { Select, Input } from '../../components/ui/Field';
import { KeySequence, key, val, nameSteps } from './KeySequence';

type Source = 'select' | 'manual';

// Builds the live "Sale with buyer TIN" sequence using either a real
// supermarket's TIN + name, or a manually typed one — so a cashier can see
// the exact keys for an actual customer, not just a generic placeholder.
export function TinSaleHelper() {
  const { data: supermarkets, isLoading } = useSupermarkets({ status: 'Active' });
  const [source, setSource] = useState<Source>('select');
  const [supermarketId, setSupermarketId] = useState('');
  const [manualTin, setManualTin] = useState('');
  const [manualName, setManualName] = useState('');
  const [price, setPrice] = useState('');
  const [qty, setQty] = useState('1');
  const [itemCode, setItemCode] = useState('');

  const selected = supermarkets?.find((s) => s.id === supermarketId);
  const tin = source === 'select' ? (selected?.tin ?? '') : manualTin;
  const name = source === 'select' ? (selected?.name ?? '') : manualName;
  const missingTin = source === 'select' && selected && !selected.tin;

  const steps = useMemo(() => {
    const base = [
      key('Mode'), key('SALE'), val('9999'), key('CLK/OK'), val('1'), key('ST'),
      val(tin || 'Buyer TIN no.'), key('ST'),
      val(price || 'Price', 'before VAT'), key('CLK'),
      val(qty || 'Qty'), key('Qty'),
      val(itemCode || 'Item code'), key('PLU'),
    ];
    const nameEntry = name ? nameSteps(name) : [val('Company name', 'via name-entry keys')];
    return [...base, ...nameEntry, key('ST', 'confirm'), key('Total')];
  }, [tin, price, qty, itemCode, name]);

  return (
    <div className="rounded-lg border border-border-tertiary bg-bg-primary p-3">
      <div className="flex items-center gap-1.5 text-[12px] font-semibold text-text-secondary mb-3">
        <Sparkles size={13} /> Live: sale with buyer TIN
      </div>

      <div className="inline-flex bg-bg-secondary rounded-lg p-1 gap-1 mb-3">
        <button
          onClick={() => setSource('select')}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-[12px] font-medium transition-colors ${
            source === 'select' ? 'bg-bg-primary text-text-primary shadow-[0_1px_2px_rgba(18,35,28,0.14)]' : 'text-text-secondary hover:text-text-primary'
          }`}
        >
          <Building2 size={13} /> Select a supermarket
        </button>
        <button
          onClick={() => setSource('manual')}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-[12px] font-medium transition-colors ${
            source === 'manual' ? 'bg-bg-primary text-text-primary shadow-[0_1px_2px_rgba(18,35,28,0.14)]' : 'text-text-secondary hover:text-text-primary'
          }`}
        >
          <Keyboard size={13} /> Type TIN manually
        </button>
      </div>

      {source === 'select' ? (
        <div className="mb-3">
          <label className="block text-[12px] font-medium text-text-secondary mb-1">Supermarket</label>
          <Select value={supermarketId} onChange={(e) => setSupermarketId(e.target.value)} disabled={isLoading}>
            <option value="">{isLoading ? 'Loading…' : 'Select…'}</option>
            {(supermarkets ?? []).map((s) => (
              <option key={s.id} value={s.id}>{s.name}{s.branch ? ` — ${s.branch}` : ''}</option>
            ))}
          </Select>
          {missingTin && (
            <div className="text-[12px] text-warning-text mt-1">
              {selected?.name} doesn't have a TIN on file yet — add one from the Supermarkets page, or type it manually below.
            </div>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3">
          <div>
            <label className="block text-[12px] font-medium text-text-secondary mb-1">Buyer TIN number</label>
            <Input value={manualTin} onChange={(e) => setManualTin(e.target.value)} placeholder="e.g. 0090056710" />
          </div>
          <div>
            <label className="block text-[12px] font-medium text-text-secondary mb-1">Company name</label>
            <Input value={manualName} onChange={(e) => setManualName(e.target.value)} placeholder="e.g. GREEN MART" />
          </div>
        </div>
      )}

      <div className="grid grid-cols-3 gap-3 mb-3">
        <div>
          <label className="block text-[12px] font-medium text-text-secondary mb-1">Price (before VAT)</label>
          <Input value={price} onChange={(e) => setPrice(e.target.value)} placeholder="e.g. 400" />
        </div>
        <div>
          <label className="block text-[12px] font-medium text-text-secondary mb-1">Quantity</label>
          <Input value={qty} onChange={(e) => setQty(e.target.value)} placeholder="1" />
        </div>
        <div>
          <label className="block text-[12px] font-medium text-text-secondary mb-1">Item code</label>
          <Input value={itemCode} onChange={(e) => setItemCode(e.target.value)} placeholder="e.g. 2" />
        </div>
      </div>

      <div className="bg-bg-secondary rounded-lg p-3 overflow-x-auto">
        <KeySequence steps={steps} />
      </div>
    </div>
  );
}
