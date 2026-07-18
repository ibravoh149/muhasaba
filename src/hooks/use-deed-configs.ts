import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { api } from '@/lib/api';
import type { UserDeedConfig } from '@/types/deed';

type UpdateCategoryPayload =
  | { user_deed_config_id: string; key: 'fard'; fard: { prayers: string[] } }
  | { user_deed_config_id: string; key: 'nawafil'; nawafil: { prayers: string[] } }
  | { user_deed_config_id: string; key: 'tahajjud'; tahajjud: { target: number } }
  | { user_deed_config_id: string; key: 'jumaat'; jumaat: { target: number } };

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
