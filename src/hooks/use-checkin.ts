import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { api } from '@/lib/api';
import { pendingCheckin, putCheckin, queueCheckin } from '@/lib/pending-checkins';
import { isConnectionError } from '@/lib/pending-logs';

export const CHECKIN_LEVELS = [1, 2, 3, 4, 5] as const;
export type CheckinLevel = (typeof CHECKIN_LEVELS)[number];

type CheckinEntry = { date: string; level: number };

const keyOf = (date: string) => ['checkin', date];

/** The answer given for a day, or null when there is none yet. */
export function useCheckin(date: string) {
  return useQuery({
    queryKey: keyOf(date),
    queryFn: async (): Promise<number | null> => {
      const waiting = await pendingCheckin(date);
      if (waiting !== null) return waiting;
      const { data } = await api.get<CheckinEntry[]>('/checkins', { params: { startDate: date, endDate: date } });
      return data[0]?.level ?? null;
    },
  });
}

export function useSaveCheckin(date: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (level: CheckinLevel) => {
      try {
        await putCheckin(date, level);
      } catch (error) {
        if (!isConnectionError(error)) throw error;
        await queueCheckin(date, level);
      }
    },
    onMutate: async (level) => {
      await queryClient.cancelQueries({ queryKey: keyOf(date) });
      const previous = queryClient.getQueryData<number | null>(keyOf(date));
      queryClient.setQueryData(keyOf(date), level);
      return { previous };
    },
    onError: (_error, _level, context) => {
      queryClient.setQueryData(keyOf(date), context?.previous ?? null);
    },
  });
}
