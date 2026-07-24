import { useQuery } from '@tanstack/react-query';

import { api } from '@/lib/api';
import type { DailySummary } from '@/types/deed';

function isToday(date: string): boolean {
  const d = new Date();
  const todayKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  return date === todayKey;
}

export function useDailySummary(date: string | null) {
  return useQuery({
    queryKey: ['daily-summary', date],
    enabled: !!date,
    staleTime: date && !isToday(date) ? Infinity : 0,
    queryFn: async () => {
      const { data } = await api.get<DailySummary>('/users-deeds/daily-summary', {
        params: { date },
      });
      return data;
    },
  });
}
