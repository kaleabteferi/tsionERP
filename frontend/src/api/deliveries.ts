import { api } from './client';
import type { Delivery } from '../types/api';

export interface CreateDeliveryInput {
  supermarket_id: string;
  qty_delivered: number;
  delivery_date?: string;
  driver?: string;
  notes?: string;
}

export interface ReportSalesInput {
  qty_sold: number;
  qty_returned: number;
  notes?: string;
}

export const deliveriesApi = {
  list: (params?: { supermarket_id?: string; status?: string }) => {
    const q = new URLSearchParams();
    if (params?.supermarket_id) q.set('supermarket_id', params.supermarket_id);
    if (params?.status) q.set('status', params.status);
    const qs = q.toString();
    return api.get<Delivery[]>(`/deliveries${qs ? `?${qs}` : ''}`);
  },
  get: (id: string) => api.get<Delivery>(`/deliveries/${id}`),
  create: (input: CreateDeliveryInput) => api.post<Delivery>('/deliveries', input),
  reportSales: (id: string, input: ReportSalesInput) => api.patch<Delivery>(`/deliveries/${id}/sales`, input),
  remove: (id: string) => api.delete<{ success: boolean }>(`/deliveries/${id}`),
};
