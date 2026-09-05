import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { deliveriesApi, type CreateDeliveryInput, type ReportSalesInput } from '../api/deliveries';
import { queryKeys } from '../api/queryClient';

export function useDeliveries(params?: { supermarket_id?: string; status?: string }) {
  return useQuery({
    queryKey: [...queryKeys.deliveries, params ?? {}],
    queryFn: () => deliveriesApi.list(params),
  });
}

function invalidateAfterDeliveryChange(qc: ReturnType<typeof useQueryClient>) {
  qc.invalidateQueries({ queryKey: queryKeys.deliveries });
  qc.invalidateQueries({ queryKey: queryKeys.supermarkets });
  qc.invalidateQueries({ queryKey: queryKeys.inventorySummary });
  // Creating, reporting sales on, and deleting a delivery all write/remove
  // inventory_transactions rows on the backend (stock_out / return entries
  // tied to that delivery) — without this, the Inventory page's transaction
  // history stays stale (e.g. still showing a row for a just-deleted
  // delivery) even though the stock totals above refresh correctly.
  qc.invalidateQueries({ queryKey: queryKeys.inventoryTransactions });
  qc.invalidateQueries({ queryKey: queryKeys.dashboard });
}

export function useCreateDelivery() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateDeliveryInput) => deliveriesApi.create(input),
    onSuccess: () => invalidateAfterDeliveryChange(qc),
  });
}

export function useReportSales() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: ReportSalesInput }) => deliveriesApi.reportSales(id, input),
    onSuccess: () => invalidateAfterDeliveryChange(qc),
  });
}

export function useDeleteDelivery() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deliveriesApi.remove(id),
    onSuccess: () => invalidateAfterDeliveryChange(qc),
  });
}
