import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { api } from '@/lib/api';
import { type DeedFrequency, type UserDeedConfig } from '@/types/deed';

type BasePayload = { user_deed_config_id: string };

type UpdateCategoryPayload =
  | (BasePayload & { key: 'fard'; fard: { prayers: string[]; frequency?: DeedFrequency } }) // we must not send frequency for fard to the backend
  | (BasePayload & { key: 'nawafil'; nawafil: { prayers: string[]; frequency?: DeedFrequency } }) // we must not send frequency for nwafil to the backend
  | (BasePayload & { key: 'tahajjud'; tahajjud: { target: number; frequency?: DeedFrequency } }) // we must not send frequency for tahajjud to the backend
  | (BasePayload & { key: 'jumaat'; jumaat: { target: number; frequency?: DeedFrequency } }) // we must not send frequency for jumaat to the backend
  | (BasePayload & {
      key: 'islamicLearning';
      islamicLearning: {
        target: number;
        target_format: 'fixed';
        unit: 'pages' | 'minutes';
        frequency: DeedFrequency;
        target_days?: string[];
      };
    })
  | (BasePayload & {
      key: 'adhkar';
      adhkar: {
        sets: string[];
        frequency: DeedFrequency;
        target_days: string[];
        reminders?: Record<string, { hour: number; minute: number } | null>;
      };
    })
  | (BasePayload & {
      key: 'kinship';
      kinship: {
        target: number;
        target_format: 'fixed';
        frequency: DeedFrequency;
        target_days: string[];
        reminder?: { hour: number; minute: number } | null;
      };
    })
  | (BasePayload & {
      key: 'almsGiving';
      almsGiving: {
        frequency: DeedFrequency;
        target?: number;
        period?: 'week' | 'month';
        target_days?: string[];
        amount_target: number | null;
        amount_period?: 'week' | 'month';
        currency?: string;
      };
    })
  | (BasePayload & {
      key: 'kindness';
      kindness: {
        frequency: DeedFrequency;
        target?: number;
        period?: 'week' | 'month';
        target_days?: string[];
        acts: string[];
      };
    })
  | (BasePayload & {
      key: 'memorization';
      memorization: {
        frequency: DeedFrequency;
        target: number;
        target_days?: string[];
        known: number[];
      };
    })
  | (BasePayload & {
      key: 'visitation';
      visitation: { target: number; period: 'week' | 'month'; overdue: 'roll' | 'drop' };
    })
  | (BasePayload & {
      key: 'fasting';
      fasting: {
        frequency: DeedFrequency;
        target_days: string[];
        sahur_time: { hour: number; minute: number } | null;
      };
    })
  | (BasePayload & {
      key: 'quran';
      quran: {
        target: number | string;
        target_format: 'fixed' | 'range';
        unit: 'pages' | 'minutes';
        frequency: DeedFrequency;
        target_days?: string[];
      };
    });
  // other goal types can have frequency sent

export function useUserDeedConfigs() {
  return useQuery({
    queryKey: ['user-deed-configs'],
    queryFn: async () => {
      const { data } = await api.get<UserDeedConfig[]>('/users-deeds-config/get-categories', {
        params: { with_progress: true },
      });
      return data;
    },
  });
}

export function useAddDeedCategories() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (ids: string[]) =>
      api.post('/users-deeds-config/add-category', { category_id: ids }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['user-deed-configs'] });
    },
  });
}

export function useUpdateDeedCategory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: UpdateCategoryPayload) =>
      api.patch('/users-deeds-config/update-category', payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['user-deed-configs'] });
      queryClient.invalidateQueries({ queryKey: ['daily-summary'] });
      queryClient.invalidateQueries({ queryKey: ['heatmap'] });
    },
  });
}

export function useSetDeedCategoryPaused() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ categoryId, paused }: { categoryId: string; paused: boolean }) =>
      api.patch(`/users-deeds-config/${paused ? 'pause' : 'resume'}-category/${categoryId}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['user-deed-configs'] });
      queryClient.invalidateQueries({ queryKey: ['daily-summary'] });
      queryClient.invalidateQueries({ queryKey: ['heatmap'] });
    },
  });
}

export function useRemoveDeedCategory() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (categoryId: string) =>
      api.delete(`/users-deeds-config/remove-category/${categoryId}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['user-deed-configs'] });
    },
  });
}
