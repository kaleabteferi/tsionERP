import { api } from './client';
import type { InventoryTransaction, Pricing, WarehouseStock } from '../types/api';

export const inventoryApi = {
  summary: () => api.get<WarehouseStock>('/inventory/summary'),
  transactions: () => api.get<InventoryTransaction[]>('/inventory/transactions'),
  stockIn: (input: { qty: number; note?: string; transaction_date?: string }) =>
    api.post<{ success: boolean; ref: string; stock: WarehouseStock }>('/inventory/stock-in', input),
  currentPrice: () => api.get<Pricing>('/inventory/price'),
  setPrice: (input: { price_per_kg: number; effective_date?: string; notes?: string }) =>
    api.post<Pricing>('/inventory/price', input),
};
