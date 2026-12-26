import { Platform } from 'react-native';

export const VISIT_KINDS = ['person', 'sick', 'children', 'elderly', 'grave', 'other'] as const;
export type VisitKind = (typeof VISIT_KINDS)[number];

export const PLACE_TYPES = ['hospital', 'children', 'elderly', 'cemetery', 'mosque', 'other'] as const;
export type PlaceType = (typeof PLACE_TYPES)[number];

export const VISITS_A_DAY_MAX = 10;
export const VISIT_TITLE_MAX = 80;
export const VISIT_PLACES_MAX = 50;

// The kinds of place that fit each kind of visit; a visit to a person has none.
export const PLACES_FOR: Record<VisitKind, readonly PlaceType[]> = {
  person: [],
  sick: ['hospital'],
  children: ['children'],
  elderly: ['elderly'],
  grave: ['cemetery'],
  other: ['mosque', 'other'],
};

export type Visit = {
  kind: VisitKind;
  contact_id: string | null;
  place_id: string | null;
  title: string | null;
};

export function asVisits(value: unknown): Visit[] {
  const raw = (value as { visits?: unknown } | null | undefined)?.visits;
  if (!Array.isArray(raw)) return [];
  return (raw as Partial<Visit>[])
    .filter((v) => !!v && VISIT_KINDS.includes(v.kind as VisitKind))
    .map((v) => ({
      kind: v.kind as VisitKind,
      contact_id: typeof v.contact_id === 'string' ? v.contact_id : null,
      place_id: typeof v.place_id === 'string' ? v.place_id : null,
      title: typeof v.title === 'string' ? v.title : null,
    }));
}

/** A link that opens the phone's maps app on a search. */
export function mapsSearchUrl(query: string): string {
  const q = encodeURIComponent(query);
  return Platform.OS === 'ios' ? `https://maps.apple.com/?q=${q}` : `https://www.google.com/maps/search/?api=1&query=${q}`;
}

export function dateKeyOf(date: Date): string {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-');
}

export function dateOfKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

/** What makes two visits the same one: the saved person, else the saved place, else the kind and the name. */
export function visitKey(visit: Pick<Visit, 'kind' | 'contact_id' | 'place_id' | 'title'>): string {
  if (visit.contact_id) return `c:${visit.contact_id}`;
  if (visit.place_id) return `p:${visit.place_id}`;
  return `t:${visit.kind}:${(visit.title ?? '').trim().toLowerCase()}`;
}

const sameVisit = (a: Visit, b: Visit) =>
  a.kind === b.kind && a.contact_id === b.contact_id && a.place_id === b.place_id && a.title === b.title;

/** What is in `from` and not in `other`, counting repeats. */
export function visitsWithout(from: Visit[], other: Visit[]): Visit[] {
  const left = [...other];
  return from.filter((visit) => {
    const at = left.findIndex((o) => sameVisit(o, visit));
    if (at === -1) return true;
    left.splice(at, 1);
    return false;
  });
}

/**
 * A save made on top of one still waiting to be sent: the change made on screen (from `was`
 * to `visits`) is applied to the waiting list, and the result starts from where the waiting
 * one did. Right whether the screen showed the waiting list or a fresh copy from the server.
 */
export function onTopOfWaiting(
  waiting: { visits: Visit[]; was: Visit[] },
  next: { visits: Visit[]; was: Visit[] },
): { visits: Visit[]; was: Visit[] } {
  const added = visitsWithout(next.visits, next.was);
  const removed = visitsWithout(next.was, next.visits);
  return {
    visits: [...visitsWithout(waiting.visits, removed), ...added],
    // A removed visit the waiting save never held is on the server only: naming it in `was` takes it out there.
    was: [...waiting.was, ...visitsWithout(removed, waiting.visits)],
  };
}
