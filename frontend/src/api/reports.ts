import { api } from './client';
import type { AgingRow, DashboardData, SalesTrendPoint } from '../types/api';

export const reportsApi = {
  dashboard: () => api.get<DashboardData>('/reports/dashboard'),
  aging: () => api.get<AgingRow[]>('/reports/aging'),
  salesTrend: (period: 'daily' | 'weekly' | 'monthly' = 'monthly') =>
    api.get<SalesTrendPoint[]>(`/reports/sales-trend?period=${period}`),
};
