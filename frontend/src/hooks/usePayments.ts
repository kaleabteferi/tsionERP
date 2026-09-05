import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { paymentsApi, type CreatePaymentInput } from '../api/payments';
import { queryKeys } from '../api/queryClient';

export function usePayments(params?: { supermarket_id?: string }) {
  return useQuery({
    queryKey: [...queryKeys.payments, params ?? {}],
    queryFn: () => paymentsApi.list(params),
  });
}

export function useCreatePayment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreatePaymentInput) => paymentsApi.create(input),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.payments });
      qc.invalidateQueries({ queryKey: queryKeys.supermarkets });
      qc.invalidateQueries({ queryKey: queryKeys.aging });
      qc.invalidateQueries({ queryKey: queryKeys.dashboard });
    },
  });
}
