import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { invalidateAfterLog } from '@/hooks/use-activity-log';
import { api } from '@/lib/api';
import type { PlaceType, VisitKind } from '@/lib/visiting';

export type VisitPlace = {
  id: string;
  name: string;
  type: PlaceType;
  address: string | null;
  phone: string | null;
  bring: string | null;
};

export type VisitPlan = {
  id: string;
  kind: VisitKind;
  contact_id: string | null;
  place_id: string | null;
  title: string;
  date: string;
  overdue: boolean;
};

export type VisitInput = {
  kind: VisitKind;
  contact_id?: string | null;
  place_id?: string | null;
  title?: string | null;
};

const PLACES = ['visiting', 'places'];
const PLANS = ['visiting', 'plans'];

export function useVisitPlaces() {
  return useQuery({
    queryKey: PLACES,
    queryFn: () => api.get<VisitPlace[]>('/visiting/places').then((r) => r.data),
  });
}

export function useVisitPlans(enabled = true) {
  return useQuery({
    queryKey: PLANS,
    queryFn: () => api.get<VisitPlan[]>('/visiting/plans').then((r) => r.data),
    enabled,
  });
}

/** Adds a place, or changes it when an id is given. */
export function useSaveVisitPlace() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...place }: Omit<VisitPlace, 'id'> & { id?: string }) =>
      id
        ? api.patch<{ place: VisitPlace }>(`/visiting/places/${id}`, place)
        : api.post<{ place: VisitPlace }>('/visiting/places', place),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['visiting'] }),
  });
}

export function useRemoveVisitPlace() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete(`/visiting/places/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['visiting'] }),
  });
}

/** Plans a visit, or changes the plan when an id is given. */
export function useSaveVisitPlan() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...plan }: VisitInput & { date: string; id?: string }) =>
      id ? api.patch(`/visiting/plans/${id}`, plan) : api.post('/visiting/plans', plan),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: PLANS }),
  });
}

export function useRemoveVisitPlan() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete(`/visiting/plans/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: PLANS }),
  });
}

/** The planned visit was made, today unless a day is given: it joins that day's log. */
export function useVisitPlanDone() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, date }: { id: string; date?: string }) =>
      api.post(`/visiting/plans/${id}/done`, date ? { date } : {}),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: PLANS });
      invalidateAfterLog(queryClient);
    },
  });
}
