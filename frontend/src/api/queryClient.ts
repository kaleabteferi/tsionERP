import { QueryClient } from '@tanstack/react-query';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 15_000,
      retry: 1,
    },
  },
});

// Central place to know which query key belongs to which resource, so a
// mutation can invalidate exactly what changed instead of guessing strings.
export const queryKeys = {
  supermarkets: ['supermarkets'] as const,
  supermarket: (id: string) => ['supermarkets', id] as const,
  deliveries: ['deliveries'] as const,
  delivery: (id: string) => ['deliveries', id] as const,
  payments: ['payments'] as const,
  inventorySummary: ['inventory', 'summary'] as const,
  inventoryTransactions: ['inventory', 'transactions'] as const,
  price: ['inventory', 'price'] as const,
  dashboard: ['reports', 'dashboard'] as const,
  aging: ['reports', 'aging'] as const,
  salesTrend: (period: string) => ['reports', 'sales-trend', period] as const,
  company: ['meta', 'company'] as const,
  attachments: ['uploads', 'attachments'] as const,
  me: ['auth', 'me'] as const,
  health: ['health'] as const,
};
