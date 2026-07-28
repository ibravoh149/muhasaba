import { useQuery } from '@tanstack/react-query';

import { fetchPageVerses } from '@/lib/quran-api';

export function useQuranPage(page: number, translationId?: number) {
  return useQuery({
    queryKey: ['quran-page', page, translationId ?? 0],
    queryFn: () => fetchPageVerses(page, translationId),
    staleTime: Infinity,
  });
}
