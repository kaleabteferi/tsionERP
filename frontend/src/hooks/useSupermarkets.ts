import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supermarketsApi, type SupermarketInput } from '../api/supermarkets';
import { queryKeys } from '../api/queryClient';

export function useSupermarkets(params?: { status?: string; search?: string }) {
  return useQuery({
    queryKey: [...queryKeys.supermarkets, params ?? {}],
    queryFn: () => supermarketsApi.list(params),
  });
}

export function useSupermarketGroups() {
  return useQuery({ queryKey: ['supermarket-groups'], queryFn: supermarketsApi.groups });
}

export function useRenameSupermarketGroup() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, name }: { id: string; name: string }) => supermarketsApi.renameGroup(id, name),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['supermarket-groups'] });
      qc.invalidateQueries({ queryKey: queryKeys.supermarkets });
      qc.invalidateQueries({ queryKey: queryKeys.deliveries });
      qc.invalidateQueries({ queryKey: queryKeys.payments });
      qc.invalidateQueries({ queryKey: queryKeys.dashboard });
      qc.invalidateQueries({ queryKey: queryKeys.aging });
      qc.invalidateQueries({ queryKey: ['followups'] });
    },
  });
}

export function useSupermarket(id: string | undefined) {
  return useQuery({
    queryKey: queryKeys.supermarket(id ?? ''),
    queryFn: () => supermarketsApi.get(id as string),
    enabled: !!id,
  });
}

export function useCreateSupermarket() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: SupermarketInput) => supermarketsApi.create(input),
    onSuccess: () => { qc.invalidateQueries({ queryKey: queryKeys.supermarkets }); qc.invalidateQueries({ queryKey: ['supermarket-groups'] }); },
  });
}

export function useUpdateSupermarket() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: SupermarketInput }) => supermarketsApi.update(id, input),
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: queryKeys.supermarkets });
      qc.invalidateQueries({ queryKey: ['supermarket-groups'] });
      qc.invalidateQueries({ queryKey: queryKeys.supermarket(vars.id) });
      qc.invalidateQueries({ queryKey: queryKeys.deliveries });
      qc.invalidateQueries({ queryKey: queryKeys.payments });
      qc.invalidateQueries({ queryKey: queryKeys.dashboard });
      qc.invalidateQueries({ queryKey: queryKeys.aging });
      qc.invalidateQueries({ queryKey: ['followups'] });
    },
  });
}

export function useDeleteSupermarket() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => supermarketsApi.remove(id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: queryKeys.supermarkets }); qc.invalidateQueries({ queryKey: ['supermarket-groups'] }); },
  });
}
