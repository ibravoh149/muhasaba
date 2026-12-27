import { useQuery } from '@tanstack/react-query';

import { api } from '@/lib/api';
import { fetchSurahRange, fetchSurahTimings } from '@/lib/quran-api';
import type { AyahRange } from '@/lib/surahs';

export type MemorizationProgress = {
  total: number;
  memorized: number;
  surahs: { surah: number; ayahs: number; memorized: number }[];
};

export const MEMORIZATION_KEY = ['memorization-progress'];

export function useMemorizationProgress() {
  return useQuery({
    queryKey: MEMORIZATION_KEY,
    queryFn: async () => {
      const { data } = await api.get<MemorizationProgress>('/users-deeds/memorization/progress');
      return data;
    },
  });
}

/** The text of a range. It never changes, so it is not fetched twice while it is in memory; it is not written to the phone's saved cache, which a whole surah would bloat. */
export function useRangeVerses(range: AyahRange | null) {
  return useQuery({
    queryKey: ['surah-range', range?.surah, range?.from, range?.to],
    enabled: !!range,
    staleTime: Infinity,
    queryFn: () => fetchSurahRange(range!.surah, range!.from, range!.to),
  });
}

/** When each word of the range is recited. The practice works without it, so it is not retried. */
export function useRangeTimings(range: AyahRange | null) {
  return useQuery({
    queryKey: ['surah-timings', range?.surah, range?.from, range?.to],
    enabled: !!range,
    staleTime: Infinity,
    retry: false,
    queryFn: () => fetchSurahTimings(range!.surah, range!.from, range!.to),
  });
}
