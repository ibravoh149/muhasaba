type Counts = Record<string, number>;

// Counts are kept while the app is open, so leaving the screen by mistake loses nothing.
// One entry per account, day and set.
const said = new Map<string, Counts>();

const keyOf = (userId: string | undefined, day: string, set: string) => `${userId ?? ''}:${day}:${set}`;

export function saidCounts(userId: string | undefined, day: string, set: string): Counts {
  return said.get(keyOf(userId, day, set)) ?? {};
}

export function saveSaidCounts(userId: string | undefined, day: string, set: string, counts: Counts) {
  said.set(keyOf(userId, day, set), counts);
}

/** How many of a set's adhkar have reached their count. */
export function finishedCount(counts: Counts, items: readonly { id: string; count: number }[]): number {
  return items.filter((item) => (counts[item.id] ?? 0) >= item.count).length;
}
