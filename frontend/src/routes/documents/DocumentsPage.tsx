import { useState } from 'react';
import { Tag, Truck, Receipt } from 'lucide-react';
import { PriceLetterTab } from './tabs/PriceLetterTab';
import { DeliveryOrderTab } from './tabs/DeliveryOrderTab';
import { ReceiptsTab } from './tabs/ReceiptsTab';

type DocType = 'price-letter' | 'delivery-order' | 'receipts';

const TABS: Array<{ key: DocType; label: string; icon: typeof Tag }> = [
  { key: 'price-letter', label: 'Price Letter', icon: Tag },
  { key: 'delivery-order', label: 'Delivery Order', icon: Truck },
  { key: 'receipts', label: 'Receipts & Delivery Notes', icon: Receipt },
];

export function DocumentsPage() {
  const [tab, setTab] = useState<DocType>('price-letter');

  return (
    <div className="space-y-4">
      <div className="inline-flex bg-bg-secondary rounded-lg p-1 gap-1">
        {TABS.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-[12px] font-medium transition-colors ${
              tab === t.key ? 'bg-bg-primary text-text-primary shadow-sm' : 'text-text-secondary hover:text-text-primary'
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
