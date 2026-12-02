// Shape of the whole database, stored as one JSON file (db.json) in a
// private GitHub repository. Mirrors the old PostgreSQL tables
// (backend/db/schema.sql); computed columns such as deliveries.qty_balance
// and sales_reports.total_value are derived on read instead of stored.

export interface GroupRow { id: string; name: string; created_at: string }

export interface SupermarketRow {
  id: string;
  code: string;
  name: string;
  group_id: string | null;
  branch: string | null;
  tin: string | null;
  contact_name: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  lat: number | null;
  lng: number | null;
  credit_limit: number;
  outstanding: number;
  status: 'Active' | 'Inactive';
  payment_terms: string;
  created_at: string;
  updated_at: string;
}

export interface PricingRow { id: string; price_per_kg: number; effective_date: string; notes: string; created_at: string }

export interface InventoryTxRow {
  id: string;
  ref: string;
  type: 'stock_in' | 'stock_out' | 'return' | 'adjustment';
  qty: number;
  note: string | null;
  delivery_id: string | null;
  transaction_date: string;
  created_at: string;
}

export interface WarehouseStockRow { id: string; current_qty: number; total_received: number; updated_at: string }

export interface DeliveryRow {
  id: string;
  fs_number: string;
  supermarket_id: string;
  qty_delivered: number;
  qty_sold: number;
  qty_returned: number;
  delivery_date: string;
  driver: string | null;
  status: 'Pending' | 'Delivered' | 'Partial';
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface SalesReportRow {
  id: string;
  delivery_id: string;
  supermarket_id: string;
  qty_sold: number;
  price_per_kg: number;
  report_date: string;
  notes: string | null;
  created_at: string;
}

export interface PaymentRow {
  id: string;
  ref: string;
  supermarket_id: string;
  amount: number;
  payment_date: string;
  method: string;
  reference_no: string | null;
  notes: string | null;
  created_at: string;
}

export interface FollowupRow {
  id: string;
  supermarket_id: string;
  kind: 'payment' | 'delivery';
  scheduled_date: string;
  notes: string;
  completed: boolean;
  created_at: string;
  updated_at: string;
}

export interface PriceLetterRow {
  id: string;
  ref: string;
  new_price: number;
  effective_date: string;
  message_body: string;
  sent_to: string[];
  created_at: string;
}

export interface Db {
  version: 1;
  supermarket_groups: GroupRow[];
  supermarkets: SupermarketRow[];
  pricing: PricingRow[];
  inventory_transactions: InventoryTxRow[];
  warehouse_stock: WarehouseStockRow;
  id_sequences: Record<string, number>;
  deliveries: DeliveryRow[];
  sales_reports: SalesReportRow[];
  payments: PaymentRow[];
  outlet_followups: FollowupRow[];
  price_letters: PriceLetterRow[];
}

export function emptyDb(): Db {
  const now = new Date().toISOString();
  return {
    version: 1,
    supermarket_groups: [],
    supermarkets: [],
    pricing: [],
    inventory_transactions: [],
    warehouse_stock: { id: uuid(), current_qty: 0, total_received: 0, updated_at: now },
    id_sequences: { supermarket_code: 0, delivery_fs_number: 0, payment_ref: 0 },
    deliveries: [],
    sales_reports: [],
    payments: [],
    outlet_followups: [],
    price_letters: [],
  };
}

// Fills in any table a db.json written by an older version is missing.
export function normalizeDb(raw: Partial<Db> | null | undefined): Db {
  const base = emptyDb();
  if (!raw || typeof raw !== 'object') return base;
  return {
    ...base,
    ...raw,
    version: 1,
    warehouse_stock: { ...base.warehouse_stock, ...(raw.warehouse_stock ?? {}) },
    id_sequences: { ...base.id_sequences, ...(raw.id_sequences ?? {}) },
  };
}

export function uuid(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  // Fallback for older mobile browsers on plain http (randomUUID needs a secure context).
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = Array.from(b, (x: number) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

// Matches the DECIMAL(…,2) columns of the old database.
export const round2 = (n: number) => Math.round((Number(n) || 0) * 100) / 100;
export const num = (v: unknown) => {
  const n = parseFloat(String(v ?? ''));
  return Number.isFinite(n) ? n : 0;
};

export function nextSequence(db: Db, name: string): number {
  db.id_sequences[name] = (db.id_sequences[name] ?? 0) + 1;
  return db.id_sequences[name];
}
