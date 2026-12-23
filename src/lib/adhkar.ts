export const ADHKAR_SETS = ['waking', 'morning', 'after_prayer', 'evening', 'before_sleep', 'mine'] as const;

/** The set made of the user's own adhkar. */
export const OWN_SET = 'mine';

export type AdhkarSetKey = (typeof ADHKAR_SETS)[number];

export const ADHKAR_ICONS: Record<AdhkarSetKey, string> = {
  waking: 'weather-sunset-up',
  morning: 'weather-sunny',
  after_prayer: 'star-crescent',
  evening: 'weather-sunset',
  before_sleep: 'weather-night',
  mine: 'heart-outline',
};

export type ReminderTime = { hour: number; minute: number };

/** A first suggestion for each set's reminder; "after prayer" has no single time of day. */
export const REMINDER_DEFAULTS: Partial<Record<AdhkarSetKey, ReminderTime>> = {
  waking: { hour: 5, minute: 30 },
  morning: { hour: 6, minute: 30 },
  evening: { hour: 17, minute: 30 },
  before_sleep: { hour: 22, minute: 0 },
  mine: { hour: 12, minute: 0 },
};

/** The goal's own sets, in the order of the day. */
export function chosenSets(config: Record<string, unknown> | undefined): AdhkarSetKey[] {
  const saved = Array.isArray(config?.sets) ? (config.sets as unknown[]) : [];
  return ADHKAR_SETS.filter((key) => saved.includes(key));
}

// When each set is usually said, as [from hour, until hour); the night wraps past midnight.
const HOURS: Partial<Record<AdhkarSetKey, [number, number]>> = {
  waking: [4, 6],
  morning: [6, 12],
  after_prayer: [12, 15],
  evening: [15, 20],
  before_sleep: [20, 4],
};

/** The set among the given ones that fits this hour of the day, if any. */
export function setForHour(hour: number, sets: readonly AdhkarSetKey[]): AdhkarSetKey | null {
  return (
    sets.find((key) => {
      const hours = HOURS[key];
      if (!hours) return false;
      const [from, until] = hours;
      return from < until ? hour >= from && hour < until : hour >= from || hour < until;
    }) ?? null
  );
}
