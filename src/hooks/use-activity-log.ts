import { useMutation, useQueryClient } from '@tanstack/react-query';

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
    },
  });
}
