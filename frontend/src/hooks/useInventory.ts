import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { inventoryApi } from '../api/inventory';
import { queryKeys } from '../api/queryClient';

export function useInventorySummary() {
  return useQuery({ queryKey: queryKeys.inventorySummary, queryFn: inventoryApi.summary });
}

export function useInventoryTransactions() {
  return useQuery({ queryKey: queryKeys.inventoryTransactions, queryFn: inventoryApi.transactions });
}

export function useCurrentPrice() {
  return useQuery({ queryKey: queryKeys.price, queryFn: inventoryApi.currentPrice });
}

function invalidateInventory(qc: ReturnType<typeof useQueryClient>) {
  qc.invalidateQueries({ queryKey: queryKeys.inventorySummary });
  qc.invalidateQueries({ queryKey: queryKeys.inventoryTransactions });
  qc.invalidateQueries({ queryKey: queryKeys.dashboard });
}

export function useStockIn() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: inventoryApi.stockIn,
    onSuccess: () => invalidateInventory(qc),
  });
}

export function useSetPrice() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: inventoryApi.setPrice,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.price });
      qc.invalidateQueries({ queryKey: queryKeys.dashboard });
    },
  });
}
