import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { api } from '@/lib/api';

export type AdhkarItem = {
  id: string;
  arabic: string;
  translation: string | null;
  count: number;
  source: string;
  note?: string | null;
};

type AdhkarContent = {
  reviewed: boolean;
  sets: { key: string; items: AdhkarItem[] }[];
};

export function useAdhkar(lang: string) {
  return useQuery({
    queryKey: ['adhkar', lang],
    staleTime: 24 * 60 * 60 * 1000,
    queryFn: () => api.get<AdhkarContent>('/adhkar', { params: { lang } }).then((r) => r.data),
  });
}

export type OwnDhikr = { text: string; meaning: string | null; count: number };

/** Adds one of the user's own adhkar, or changes it when an id is given. */
export function useSaveOwnDhikr() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...dhikr }: OwnDhikr & { id?: string }) =>
      id ? api.patch(`/adhkar/mine/${id}`, dhikr) : api.post('/adhkar/mine', dhikr),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['adhkar'] }),
  });
}

export function useRemoveOwnDhikr() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete(`/adhkar/mine/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['adhkar'] }),
  });
}
