export const KINDNESS_ACTS = [
  'smile',
  'feed',
  'gift',
  'neighbour',
  'home',
  'harm',
  'forgive',
  'dua',
  'animal',
  'other',
] as const;
export type KindnessAct = (typeof KINDNESS_ACTS)[number];

/** The known acts in a saved list, in the list's own order. */
export function asActs(value: unknown): KindnessAct[] {
  const raw = Array.isArray(value) ? (value as unknown[]) : [];
  return KINDNESS_ACTS.filter((act) => raw.includes(act));
}
