import { api } from './client';
import type { Payment } from '../types/api';

export interface CreatePaymentInput {
  supermarket_id: string;
  amount: number;
  payment_date?: string;
  method?: string;
  reference_no?: string;
  notes?: string;
}

export const paymentsApi = {
  list: (params?: { supermarket_id?: string }) => {
    const q = new URLSearchParams();
    if (params?.supermarket_id) q.set('supermarket_id', params.supermarket_id);
    const qs = q.toString();
    return api.get<Payment[]>(`/payments${qs ? `?${qs}` : ''}`);
  },
  create: (input: CreatePaymentInput) => api.post<Payment>('/payments', input),
};
