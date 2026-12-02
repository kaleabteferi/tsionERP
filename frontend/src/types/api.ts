export interface Supermarket {
  id: string;
  group_id: string | null;
  code: string;
  name: string;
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
  consignment_stock?: number;
  created_at: string;
  updated_at: string;
}

export interface SupermarketGroup {
  id: string;
  name: string;
  branch_count: number;
}

export interface SupermarketDetail extends Supermarket {
  deliveries: Delivery[];
  payments: Payment[];
}

export interface Delivery {
  id: string;
  fs_number: string;
  supermarket_id: string;
  supermarket_name?: string;
  supermarket_branch?: string;
  supermarket_code?: string;
  qty_delivered: number;
  qty_sold: number;
  qty_returned: number;
  qty_balance: number;
  delivery_date: string;
  driver: string | null;
  status: 'Pending' | 'Delivered' | 'Partial';
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface Payment {
  id: string;
  ref: string;
  supermarket_id: string;
  supermarket_name?: string;
  supermarket_branch?: string;
  supermarket_code?: string;
  amount: number;
  payment_date: string;
  method: string;
  reference_no: string | null;
  notes: string | null;
  created_at: string;
}

export interface WarehouseStock {
  id: string;
  current_qty: number;
  total_received: number;
  total_distributed: number;
  at_supermarkets: number;
  total_returned: number;
  updated_at: string;
}

export interface InventoryTransaction {
  id: string;
  ref: string;
  type: 'stock_in' | 'stock_out' | 'return' | 'adjustment';
  qty: number;
  note: string | null;
  delivery_id: string | null;
  transaction_date: string;
  created_at: string;
}

export interface Pricing {
  id?: string;
  price_per_kg: number;
  effective_date: string;
  notes?: string;
}

export interface DashboardData {
  warehouse: Pick<WarehouseStock, 'current_qty' | 'total_received'>;
  receivables: { total: number; over_limit: number; near_limit: number };
  sales: { total_revenue: number; total_kg: number };
  top_supermarkets: Array<{ id: string; name: string; total_sold: number; revenue: number }>;
  dormant_supermarkets: Array<{ id: string; name: string; last_delivery: string | null; days_since: number | null }>;
}

export interface AgingRow {
  code: string;
  name: string;
  credit_limit: number;
  outstanding: number;
  paid_last_7: number;
  last_payment_date: string | null;
  last_delivery_date: string | null;
}

export interface SalesTrendPoint {
  period: string;
  qty_sold: number;
  revenue: number;
  active_supermarkets: number;
}

export interface CompanyInfo {
  name: string;
  phone: string;
  address: string;
  tin: string;
  tagline: string;
  vatMode: 'inclusive' | 'exclusive' | 'exempt' | 'none';
  vatRate: number;
}

export interface Attachment {
  id: string;
  filename: string;
  originalName: string;
  size: number;
  uploadedAt: string;
  url: string;
}

export interface User {
  id: string;
  email: string;
  name: string | null;
}

export interface ApiError {
  error: string;
}
