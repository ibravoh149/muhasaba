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
