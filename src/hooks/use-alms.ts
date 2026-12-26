import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { api } from '@/lib/api';

export type AlmsRecipient = {
  id: string;
  name: string;
  bank: string | null;
  account_number: string | null;
  account_name: string | null;
};

const KEY = ['alms-recipients'];

export function useAlmsRecipients() {
  return useQuery({
    queryKey: KEY,
    queryFn: () => api.get<AlmsRecipient[]>('/alms/recipients').then((r) => r.data),
  });
}

/** Adds a place to give, or changes it when an id is given. */
export function useSaveAlmsRecipient() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...recipient }: Omit<AlmsRecipient, 'id'> & { id?: string }) =>
      id ? api.patch(`/alms/recipients/${id}`, recipient) : api.post('/alms/recipients', recipient),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: KEY }),
  });
}

export function useRemoveAlmsRecipient() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete(`/alms/recipients/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: KEY }),
  });
}
