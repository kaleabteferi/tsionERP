import { api } from './client';
import type { Supermarket, SupermarketDetail, SupermarketGroup } from '../types/api';

export interface SupermarketInput {
  name: string;
  group_id?: string | null;
  branch?: string;
  tin?: string;
  contact_name?: string;
  phone?: string;
  email?: string;
  address?: string;
  lat?: number | null;
  lng?: number | null;
  credit_limit?: number;
  status?: 'Active' | 'Inactive';
  payment_terms?: string;
}

export const supermarketsApi = {
  groups: () => api.get<SupermarketGroup[]>('/supermarkets/groups'),
  renameGroup: (id: string, name: string) => api.put<SupermarketGroup>(`/supermarkets/groups/${id}`, { name }),
  list: (params?: { status?: string; search?: string }) => {
    const q = new URLSearchParams();
    if (params?.status) q.set('status', params.status);
    if (params?.search) q.set('search', params.search);
    const qs = q.toString();
    return api.get<Supermarket[]>(`/supermarkets${qs ? `?${qs}` : ''}`);
  },
  get: (id: string) => api.get<SupermarketDetail>(`/supermarkets/${id}`),
  create: (input: SupermarketInput) => api.post<Supermarket>('/supermarkets', input),
  update: (id: string, input: SupermarketInput) => api.put<Supermarket>(`/supermarkets/${id}`, input),
  remove: (id: string) => api.delete<{ success: boolean }>(`/supermarkets/${id}`),
};
