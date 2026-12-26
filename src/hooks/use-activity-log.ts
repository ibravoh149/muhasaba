import { useMutation, useQueryClient } from '@tanstack/react-query';

import { CHALLENGE_KEY, CHALLENGE_LISTS_KEY } from '@/hooks/use-challenges';
import { dropPendingLog, fromWaitingStart, isTemporaryFailure, pendingLogsSettled, postLog, queueLog } from '@/lib/pending-logs';
import type { DailySummary, LogDeedPayload } from '@/types/deed';

export type { LogDeedPayload } from '@/types/deed';

export type LogResult = { queued: boolean };

export function useLogActivity() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: LogDeedPayload): Promise<LogResult> => {
      await pendingLogsSettled();
      try {
        await postLog(await fromWaitingStart(payload));
        await dropPendingLog(payload);
        return { queued: false };
      } catch (error) {
        if (!isTemporaryFailure(error)) throw error;
        // No connection, or the server is down: keep it on the phone and send it when the server is back.
        await queueLog(payload);
        return { queued: true };
      }
    },
    onSuccess: ({ queued }, payload) => {
      if (queued) {
        // Show the day as logged from what was just entered; the real figures come on sync.
        queryClient.setQueryData<DailySummary>(['daily-summary', payload.date], (old) =>
          old
            ? {
                ...old,
                categories: old.categories.map((c) =>
                  c.category.id === payload.category_id
                    ? {
                        ...c,
                        status: payload.status ?? 'completed',
                        value: payload.value ?? null,
                        logged_at: new Date().toISOString(),
                      }
                    : c,
                ),
              }
            : old,
        );
        return;
      }
      invalidateAfterLog(queryClient);
    },
  });
}

export function invalidateAfterLog(queryClient: ReturnType<typeof useQueryClient>) {
  queryClient.invalidateQueries({ queryKey: ['heatmap'] });
  queryClient.invalidateQueries({ queryKey: ['daily-summary'] });
  queryClient.invalidateQueries({ queryKey: ['user-deed-configs'] });
  // A log can change challenge progress on the server.
  queryClient.invalidateQueries({ queryKey: CHALLENGE_LISTS_KEY });
  queryClient.invalidateQueries({ queryKey: CHALLENGE_KEY });
}
