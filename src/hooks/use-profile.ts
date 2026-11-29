import { useMutation, useQuery } from '@tanstack/react-query';

import { api } from '@/lib/api';
import { queryClient } from '@/lib/query-client';
import type { ProfileResponse, UpdateProfileBody } from '@/types/user';

export function useProfile() {
  return useQuery({
    queryKey: ['profile'],
    queryFn: () => api.get<ProfileResponse>('/users/profile').then((r) => r.data),
  });
}

export function useUpdateProfile() {
  return useMutation({
    mutationFn: (body: UpdateProfileBody) =>
      api.patch<ProfileResponse>('/users/profile', body).then((r) => r.data),
    onMutate: async (body) => {
      await queryClient.cancelQueries({ queryKey: ['profile'] });
      const previous = queryClient.getQueryData<ProfileResponse>(['profile']);
      queryClient.setQueryData<ProfileResponse>(['profile'], (old) =>
        old ? ({ ...old, ...body } as ProfileResponse) : old,
      );
      return { previous };
    },
    onError: (_err, _body, context) => {
      if (context?.previous) {
        queryClient.setQueryData(['profile'], context.previous);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['profile'] });
    },
  });
}
