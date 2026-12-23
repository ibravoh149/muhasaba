import { useQuery } from '@tanstack/react-query';

import { api } from '@/lib/api';

export type AdhkarItem = {
  id: string;
  arabic: string;
  translation: string | null;
  count: number;
  source: string;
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
