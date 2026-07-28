import { useQuery } from '@tanstack/react-query';

import { fetchChapters } from '@/lib/quran-api';

export function useQuranChapters() {
  return useQuery({
    queryKey: ['quran-chapters'],
    queryFn: fetchChapters,
    staleTime: Infinity,
  });
}
