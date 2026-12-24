import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { api } from '@/lib/api';

export type KinContact = {
  id: string;
  name: string;
  phone: string | null;
  group_id: string | null;
  note: string | null;
  last_reached_on: string | null;
};

export type KinGroup = { id: string; name: string; every_days: number | null };

export type KinToday = {
  date: string;
  has_goal: boolean;
  target: number;
  extra: number;
  reached: KinContact[];
  suggested: KinContact[];
};

const KEY = ['kinship'];

export function useKinContacts() {
  return useQuery({
    queryKey: [...KEY, 'contacts'],
    queryFn: () => api.get<KinContact[]>('/kinship/contacts').then((r) => r.data),
  });
}

export function useKinGroups() {
  return useQuery({
    queryKey: [...KEY, 'groups'],
    queryFn: () => api.get<KinGroup[]>('/kinship/groups').then((r) => r.data),
  });
}

/** Who was reached today and who is most overdue. */
export function useKinToday() {
  return useQuery({
    queryKey: [...KEY, 'today'],
    queryFn: () => api.get<KinToday>('/kinship/today').then((r) => r.data),
  });
}

type ContactInput = Pick<KinContact, 'name' | 'phone' | 'group_id' | 'note'>;

/** Adds a person, or changes them when an id is given. */
export function useSaveKinContact() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...contact }: ContactInput & { id?: string }) =>
      id ? api.patch(`/kinship/contacts/${id}`, contact) : api.post('/kinship/contacts', contact),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: KEY }),
  });
}

const IMPORT_BATCH = 50;

type ImportResult = { created: number; skipped: number; dropped: number };

/** Adds several people at once; the server takes them in batches and skips numbers already held. */
export function useImportKinContacts() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (people: { name: string; phone: string | null }[]) => {
      const total: ImportResult = { created: 0, skipped: 0, dropped: 0 };
      for (let i = 0; i < people.length; i += IMPORT_BATCH) {
        const { data } = await api.post<ImportResult>('/kinship/contacts/import', {
          contacts: people.slice(i, i + IMPORT_BATCH),
        });
        total.created += data.created;
        total.skipped += data.skipped;
        total.dropped += data.dropped;
        if (data.dropped > 0) {
          total.dropped += Math.max(0, people.length - i - IMPORT_BATCH);
          break;
        }
      }
      return total;
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: KEY }),
  });
}

export function useRemoveKinContact() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete(`/kinship/contacts/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: KEY }),
  });
}

export function useSaveKinGroup() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...group }: Omit<KinGroup, 'id'> & { id?: string }) =>
      id ? api.patch(`/kinship/groups/${id}`, group) : api.post('/kinship/groups', group),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: KEY }),
  });
}

export function useRemoveKinGroup() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete(`/kinship/groups/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: KEY }),
  });
}
