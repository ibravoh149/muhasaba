import { useEffect } from 'react';

import * as Notifications from 'expo-notifications';

import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { CHALLENGE_KEY, CHALLENGE_LISTS_KEY, INBOX_KEY } from '@/hooks/use-challenges';
import { api } from '@/lib/api';
import type { CursorPage, InboxItem } from '@/types/challenge';

const PAGE_SIZE = 20;
const UNREAD_KEY = [...INBOX_KEY, 'unread'] as const;

export function useInbox() {
  return useInfiniteQuery({
    staleTime: 5_000,
    queryKey: [...INBOX_KEY, 'list'],
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) =>
      api
        .get<CursorPage<InboxItem>>('/notifications', {
          params: { limit: PAGE_SIZE, ...(pageParam && { cursor: pageParam }) },
        })
        .then((r) => r.data),
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    select: (data) => data.pages.flatMap((p) => p.docs),
  });
}

export function useUnreadCount(enabled = true) {
  return useQuery({
    staleTime: 15_000,
    queryKey: UNREAD_KEY,
    queryFn: () =>
      api.get<{ count: number }>('/notifications/unread-count').then((r) => r.data.count),
    enabled,
  });
}

export function useMarkAllRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api.patch('/notifications/read-all'),
    onSuccess: () => {
      queryClient.setQueryData(UNREAD_KEY, 0);
      return queryClient.invalidateQueries({ queryKey: INBOX_KEY });
    },
  });
}

// A push that lands while the app is open means the inbox changed, and usually the
// challenge it's about too (joined, accepted, rescheduled or deleted).
export function useRefreshInboxOnPush(enabled: boolean) {
  const queryClient = useQueryClient();
  useEffect(() => {
    if (!enabled) return;
    const subscription = Notifications.addNotificationReceivedListener((notification) => {
      const data = notification.request.content.data as { type?: string } | null;
      if (data?.type?.startsWith('challenge_')) {
        void queryClient.invalidateQueries({ queryKey: INBOX_KEY });
        void queryClient.invalidateQueries({ queryKey: CHALLENGE_LISTS_KEY });
        void queryClient.invalidateQueries({ queryKey: CHALLENGE_KEY });
      }
    });
    return () => subscription.remove();
  }, [enabled, queryClient]);
}
