import { useQuery } from '@tanstack/react-query';

import { fetchPageVerses, readSavedArabicPage } from '@/lib/quran-api';

export function useQuranPage(page: number, translationId?: number) {
  return useQuery({
    queryKey: ['quran-page', page, translationId ?? 0],
    queryFn: () => fetchPageVerses(page, translationId),
    staleTime: Infinity,
  });
}

export function useSavedArabicPage(page: number, enabled: boolean) {
  return useQuery({
    queryKey: ['quran-page-saved-arabic', page],
    queryFn: () => readSavedArabicPage(page),
    enabled,
    gcTime: 0,
  });
}
