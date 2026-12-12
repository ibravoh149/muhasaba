import { useMutation, useQueryClient } from '@tanstack/react-query';

import { CHALLENGE_KEY, CHALLENGE_LISTS_KEY } from '@/hooks/use-challenges';
import { api } from '@/lib/api';
import type { LogDeedPayload } from '@/types/deed';

export type { LogDeedPayload } from '@/types/deed';

export function useLogActivity() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: LogDeedPayload) =>
      api.post('/users-deeds/log', payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['heatmap'] });
      queryClient.invalidateQueries({ queryKey: ['daily-summary'] });
      queryClient.invalidateQueries({ queryKey: ['user-deed-configs'] });
      // A log can change challenge progress on the server.
      queryClient.invalidateQueries({ queryKey: CHALLENGE_LISTS_KEY });
      queryClient.invalidateQueries({ queryKey: CHALLENGE_KEY });
    },
  });
}
