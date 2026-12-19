import type { UserDeedConfig } from '@/types/deed';

type PrayerTime = { key: string; timeMs: number };

const timeOf = (prayers: PrayerTime[], key: string) => prayers.find((p) => p.key === key)?.timeMs;

/** Whether this is a sensible moment to be asked about a goal, going by the user's prayer times. */
function fitsNow(config: UserDeedConfig, prayers: PrayerTime[], nowMs: number): boolean {
  if (prayers.length === 0) return true;
  const started = (key: string) => {
    const at = timeOf(prayers, key);
    return at !== undefined && at <= nowMs;
  };
  switch (config.category_id.key) {
    case 'fard':
    case 'nawafil': {
      const tracked = Array.isArray(config.config.prayers) ? (config.config.prayers as string[]) : [];
      const known = tracked.filter((p) => timeOf(prayers, p) !== undefined);
      return known.length > 0 ? known.some(started) : started('fajr');
    }
    case 'jumaat':
      return started('dhuhr');
    case 'tahajjud':
      return started('isha') || !started('fajr');
    case 'fasting':
      return started('maghrib');
    default:
      return true;
  }
}

const behindFirst = (a: UserDeedConfig, b: UserDeedConfig) =>
  (a.progress?.percentage ?? 0) - (b.progress?.percentage ?? 0);

/**
 * The one goal to suggest right now, from those due today and not yet logged: one that fits
 * the time of day, and among those the one furthest behind this month. None when nothing
 * left can be done yet (fasting before sunset, say).
 */
export function pickDeedForNow(
  dueUnlogged: UserDeedConfig[],
  prayers: PrayerTime[],
  nowMs: number,
): UserDeedConfig | null {
  if (dueUnlogged.length === 0) return null;
  const fitting = dueUnlogged.filter((c) => fitsNow(c, prayers, nowMs));
  return [...fitting].sort(behindFirst)[0] ?? null;
}
