import { useEffect, useState } from 'react';
import { Tag, Truck, Receipt } from 'lucide-react';
import { PriceLetterTab } from './tabs/PriceLetterTab';
import { DeliveryOrderTab } from './tabs/DeliveryOrderTab';
import { ReceiptsTab } from './tabs/ReceiptsTab';
import { preloadPdf } from '../../api/pdf';

type DocType = 'price-letter' | 'delivery-order' | 'receipts';

const TABS: Array<{ key: DocType; label: string; icon: typeof Tag }> = [
  { key: 'price-letter', label: 'Price letter', icon: Tag },
  { key: 'delivery-order', label: 'Delivery order', icon: Truck },
  { key: 'receipts', label: 'Receipts & delivery notes', icon: Receipt },
];

export function DocumentsPage() {
  useEffect(preloadPdf, []);
  const [tab, setTab] = useState<DocType>('price-letter');

  return (
    <div className="space-y-4">
      <div role="tablist" className="flex w-full sm:inline-flex sm:w-auto overflow-x-auto bg-bg-primary border border-border-tertiary rounded-lg p-1 gap-1">
        {TABS.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            role="tab"
            aria-selected={tab === t.key}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-md text-[13px] font-medium whitespace-nowrap transition-colors ${
              tab === t.key ? 'bg-brand-700 text-white' : 'text-text-secondary hover:bg-bg-secondary hover:text-text-primary'
            }`}
          >
            <t.icon size={14} /> {t.label}
          </button>
        ))}
      </div>

      {tab === 'price-letter' && <PriceLetterTab />}
      {tab === 'delivery-order' && <DeliveryOrderTab />}
      {tab === 'receipts' && <ReceiptsTab />}
    </div>
  );
}
