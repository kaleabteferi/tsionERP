import { useQuery } from '@tanstack/react-query';
import { reportsApi } from '../api/reports';
import { queryKeys } from '../api/queryClient';

export function useDashboard() {
  return useQuery({ queryKey: queryKeys.dashboard, queryFn: reportsApi.dashboard });
}

export function useAging() {
  return useQuery({ queryKey: queryKeys.aging, queryFn: reportsApi.aging });
}

export function useSalesTrend(period: 'daily' | 'weekly' | 'monthly' = 'monthly') {
  return useQuery({ queryKey: queryKeys.salesTrend(period), queryFn: () => reportsApi.salesTrend(period) });
}
