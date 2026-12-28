import { useRef } from 'react';

import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';

import { api } from '@/lib/api';
import type {
  ChallengeByCode,
  ChallengeDetail,
  ChallengeInvitation,
  CreateChallengeBody,
  CreatedChallenge,
  CreatedDraft,
  CursorPage,
  DiscoverChallenge,
  InviteResult,
  JoinedChallenge,
  JoinedStatusFilter,
  Leaderboard,
  PersonProfile,
  ProgressCalendar,
  SentInvite,
  UpdateChallengeBody,
} from '@/types/challenge';

const PAGE_SIZE = 10;
const LEADERBOARD_PAGE = 50;
// Challenge data changes because of other people (joins, requests, invites, logs),
// so it goes stale much sooner than the app's 60s default.
const SOCIAL_STALE_TIME = 5_000;

// Everything challenge-related lives under these two roots so a mutation (or a deed
// log, which changes progress) can refresh it all with one invalidation.
export const CHALLENGE_LISTS_KEY = ['challenges'] as const;
export const CHALLENGE_KEY = ['challenge'] as const;
export const INBOX_KEY = ['inbox'] as const;

function useCursorList<T>(key: readonly unknown[], path: string, params?: object) {
  return useInfiniteQuery({
    staleTime: SOCIAL_STALE_TIME,
    queryKey: key,
    placeholderData: keepPreviousData,
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) =>
      api
        .get<CursorPage<T>>(path, {
          params: { ...params, limit: PAGE_SIZE, ...(pageParam && { cursor: pageParam }) },
        })
        .then((r) => r.data),
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    select: (data) => data.pages.flatMap((p) => p.docs),
  });
}

export function useDiscoverChallenges(search = '', categoryId: string | null = null) {
  const params = { ...(search && { search }), ...(categoryId && { category_id: categoryId }) };
  return useCursorList<DiscoverChallenge>([...CHALLENGE_LISTS_KEY, 'discover', params], '/challenges', params);
}

export function useJoinedChallenges(status?: JoinedStatusFilter) {
  return useCursorList<JoinedChallenge>(
    [...CHALLENGE_LISTS_KEY, 'joined', status ?? 'all'],
    '/challenges/joined',
    status ? { status } : undefined,
  );
}

export function useCreatedChallenges() {
  return useCursorList<CreatedChallenge>(
    [...CHALLENGE_LISTS_KEY, 'created'],
    '/challenges/my-challenges',
  );
}

export function useChallenge(id: string | undefined) {
  return useQuery({
    staleTime: SOCIAL_STALE_TIME,
    queryKey: [...CHALLENGE_KEY, id],
    queryFn: () => api.get<ChallengeDetail>(`/challenges/${id}`).then((r) => r.data),
    enabled: !!id,
  });
}

export function useChallengeByCode(code: string | undefined) {
  return useQuery({
    staleTime: SOCIAL_STALE_TIME,
    queryKey: [...CHALLENGE_KEY, 'code', code],
    queryFn: () =>
      api
        .get<{ data: ChallengeByCode | null }>(`/challenges/get-by-code/${code}`)
        .then((r) => r.data.data),
    enabled: !!code,
    retry: false,
  });
}

export function useChallengeLeaderboard(id: string | undefined) {
  const query = useInfiniteQuery({
    staleTime: SOCIAL_STALE_TIME,
    // Not 'leaderboard': phones still hold the board saved under that name before it came in pages.
    queryKey: [...CHALLENGE_KEY, id, 'leaderboard-pages'],
    initialPageParam: 1,
    queryFn: ({ pageParam }) =>
      api
        .get<Leaderboard>(`/challenges/${id}/get-participant-leader-board`, {
          params: { page: pageParam, limit: LEADERBOARD_PAGE },
        })
        .then((r) => r.data),
    getNextPageParam: (last) => (last.mode !== 'group' && last.hasNextPage ? last.nextPage : undefined),
    enabled: !!id,
  });
  // Screens read it as one board: the first page's own fields, with every loaded row.
  const first = query.data?.pages[0];
  const data: Leaderboard | undefined =
    first && first.mode !== 'group'
      ? { ...first, docs: query.data!.pages.flatMap((page) => (page.mode === 'group' ? [] : page.docs)) }
      : first;
  return { ...query, data };
}

export function useProgressCalendar(id: string | undefined, enabled = true) {
  return useQuery({
    staleTime: SOCIAL_STALE_TIME,
    queryKey: [...CHALLENGE_KEY, id, 'calendar'],
    queryFn: () =>
      api.get<ProgressCalendar>(`/challenges/${id}/get-progress-calendar`).then((r) => r.data),
    enabled: !!id && enabled,
  });
}

export function useJoinRequests(id: string | undefined, enabled = true) {
  return useQuery({
    staleTime: SOCIAL_STALE_TIME,
    queryKey: [...CHALLENGE_KEY, id, 'requests'],
    queryFn: () =>
      api.get<PersonProfile[]>(`/challenges/${id}/get-join-requests`).then((r) => r.data),
    enabled: !!id && enabled,
  });
}

export function useSentInvites(id: string | undefined, enabled = true) {
  return useQuery({
    staleTime: SOCIAL_STALE_TIME,
    queryKey: [...CHALLENGE_KEY, id, 'invites'],
    queryFn: () => api.get<SentInvite[]>(`/challenges/${id}/invites`).then((r) => r.data),
    enabled: !!id && enabled,
  });
}

export function useInvitations() {
  return useQuery({
    staleTime: SOCIAL_STALE_TIME,
    queryKey: [...CHALLENGE_LISTS_KEY, 'invitations'],
    queryFn: () =>
      api.get<ChallengeInvitation[]>('/challenges/invitations').then((r) => r.data),
  });
}

export function usePreviousPartners(notInChallengeId?: string) {
  return useQuery({
    staleTime: SOCIAL_STALE_TIME,
    queryKey: ['challenge-partners', notInChallengeId ?? null],
    queryFn: () =>
      api
        .get<PersonProfile[]>('/challenges/previous-partners', {
          params: notInChallengeId ? { not_in: notInChallengeId } : undefined,
        })
        .then((r) => r.data),
  });
}

export function usePeopleSearch(query: string) {
  const q = query.trim();
  return useQuery({
    staleTime: SOCIAL_STALE_TIME,
    queryKey: ['people-search', q],
    queryFn: () =>
      api.get<PersonProfile[]>('/users/search', { params: { q } }).then((r) => r.data),
    enabled: q.length >= 2,
  });
}

function useInvalidateChallenges() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: CHALLENGE_LISTS_KEY }),
      queryClient.invalidateQueries({ queryKey: CHALLENGE_KEY }),
    ]);
}

// Creating saves a draft; publishing makes it visible and joins the creator. The
// create screen does both in one go.
export function useCreateChallenge() {
  const invalidate = useInvalidateChallenges();
  // The draft from an attempt whose publish step failed, so trying again publishes
  // that one instead of leaving a second draft behind.
  const saved = useRef<{ key: string; draft: CreatedDraft } | null>(null);
  return useMutation({
    mutationFn: async (body: CreateChallengeBody) => {
      const key = JSON.stringify(body);
      let draft = saved.current?.key === key ? saved.current.draft : null;
      if (!draft) {
        draft = (await api.post<CreatedDraft>('/challenges', body)).data;
        saved.current = { key, draft };
      }
      await api.patch(`/challenges/${draft.id}/publish`);
      saved.current = null;
      return draft;
    },
    // Also after a failure: a draft may have been saved and belongs in the Created list.
    onSettled: invalidate,
  });
}

/** Publishes a draft that was left behind when publishing failed. */
export function usePublishChallenge() {
  const invalidate = useInvalidateChallenges();
  return useMutation({
    mutationFn: (id: string) => api.patch(`/challenges/${id}/publish`),
    onSuccess: invalidate,
  });
}

export function useJoinChallenge() {
  const invalidate = useInvalidateChallenges();
  return useMutation({
    mutationFn: (id: string) =>
      api.post<{ message: string }>(`/challenges/${id}/join`).then((r) => r.data),
    onSuccess: invalidate,
  });
}

export function useLeaveChallenge() {
  const invalidate = useInvalidateChallenges();
  return useMutation({
    mutationFn: (id: string) => api.delete(`/challenges/${id}/leave-challenge`),
    onSuccess: invalidate,
  });
}

export function useRemoveParticipant() {
  const invalidate = useInvalidateChallenges();
  return useMutation({
    mutationFn: ({ id, userId }: { id: string; userId: string }) =>
      api.delete(`/challenges/${id}/participants/${userId}`),
    onSuccess: invalidate,
  });
}

export function useReportChallenge() {
  return useMutation({
    mutationFn: ({ id, reason, userId }: { id: string; reason: string; userId?: string }) =>
      api.post(`/challenges/${id}/report`, { reason, ...(userId && { user_id: userId }) }),
  });
}

export function useDeleteChallenge() {
  const invalidate = useInvalidateChallenges();
  return useMutation({
    mutationFn: (id: string) => api.delete(`/challenges/${id}/delete-challenge`),
    onSuccess: invalidate,
  });
}

export function useRespondToJoinRequest() {
  const invalidate = useInvalidateChallenges();
  return useMutation({
    mutationFn: ({
      challengeId,
      userId,
      accept,
    }: {
      challengeId: string;
      userId: string;
      accept: boolean;
    }) =>
      api.patch(
        `/challenges/${challengeId}/${accept ? 'accept' : 'reject'}-requests/${userId}`,
      ),
    // Also after a refusal: the request may be gone, and the list should say so.
    onSettled: invalidate,
  });
}

export function useInviteToChallenge() {
  return useMutation({
    mutationFn: ({ id, userIds, message }: { id: string; userIds: string[]; message?: string }) =>
      api
        .post<InviteResult>(`/challenges/${id}/invites`, {
          user_ids: userIds,
          ...(message?.trim() && { message: message.trim() }),
        })
        .then((r) => r.data),
  });
}

export function useUpdateChallenge() {
  const invalidate = useInvalidateChallenges();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: UpdateChallengeBody }) =>
      api.patch<ChallengeDetail>(`/challenges/${id}`, body).then((r) => r.data),
    onSuccess: invalidate,
  });
}

export function useCancelJoinRequest() {
  const invalidate = useInvalidateChallenges();
  return useMutation({
    mutationFn: (id: string) => api.delete(`/challenges/${id}/join-request`),
    onSuccess: invalidate,
  });
}

export function useDeclineInvite() {
  const queryClient = useQueryClient();
  const invalidate = useInvalidateChallenges();
  return useMutation({
    mutationFn: (id: string) => api.delete(`/challenges/${id}/invite`),
    onSuccess: () =>
      Promise.all([invalidate(), queryClient.invalidateQueries({ queryKey: INBOX_KEY })]),
  });
}
