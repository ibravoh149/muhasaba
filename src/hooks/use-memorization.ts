import { useQuery } from '@tanstack/react-query';

import { api } from '@/lib/api';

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
