import { useMemo } from 'react';

import { CalculationMethod, Coordinates, Prayer, PrayerTimes } from 'adhan';

import { useProfile } from './use-profile';

export type PrayerKey = 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';

export type PrayerEntry = {
  key: PrayerKey;
  timeMs: number;
  displayTime: string;
};

export type PrayerTimesResult = {
  prayers: PrayerEntry[];
  currentIndex: number | null;
  nextIndex: number | null;
  isLoading: boolean;
  hasLocation: boolean;
};

const PRAYER_ORDER: PrayerKey[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];

type PrayerValue = (typeof Prayer)[keyof typeof Prayer];

const PRAYER_TO_KEY: Partial<Record<PrayerValue, PrayerKey>> = {
  [Prayer.Fajr]: 'fajr',
  [Prayer.Dhuhr]: 'dhuhr',
  [Prayer.Asr]: 'asr',
  [Prayer.Maghrib]: 'maghrib',
  [Prayer.Isha]: 'isha',
};

function formatTime(date: Date, timezone: string): string {
  return new Intl.DateTimeFormat(undefined, {
    hour: 'numeric',
    minute: '2-digit',
    timeZone: timezone,
  }).format(date);
}

export function usePrayerTimes(): PrayerTimesResult {
  const { data: profile, isLoading } = useProfile();

  // Include today's date string so times recompute at midnight
  const today = new Date().toDateString();

  return useMemo(() => {
    if (isLoading) {
      return { prayers: [], currentIndex: null, nextIndex: null, isLoading: true, hasLocation: false };
    }

    const lat = profile?.location?.latitude;
    const lng = profile?.location?.longitude;

    // Profile timezone preferred — it matches the stored coordinates.
    // Device timezone is the fallback for users who set location before timezone was captured.
    const timezone = profile?.location?.timezone
      ?? Intl.DateTimeFormat().resolvedOptions().timeZone;

    if (!lat || !lng) {
      return { prayers: [], currentIndex: null, nextIndex: null, isLoading: false, hasLocation: false };
    }

    const coords = new Coordinates(lat, lng);
    const params = CalculationMethod.MuslimWorldLeague();
    const times = new PrayerTimes(coords, new Date(), params);

    const prayers: PrayerEntry[] = [
      { key: 'fajr',    timeMs: times.fajr.getTime(),    displayTime: formatTime(times.fajr, timezone) },
      { key: 'dhuhr',   timeMs: times.dhuhr.getTime(),   displayTime: formatTime(times.dhuhr, timezone) },
      { key: 'asr',     timeMs: times.asr.getTime(),     displayTime: formatTime(times.asr, timezone) },
      { key: 'maghrib', timeMs: times.maghrib.getTime(), displayTime: formatTime(times.maghrib, timezone) },
      { key: 'isha',    timeMs: times.isha.getTime(),    displayTime: formatTime(times.isha, timezone) },
    ];

    const currentKey = PRAYER_TO_KEY[times.currentPrayer()] ?? null;
    const nextKey    = PRAYER_TO_KEY[times.nextPrayer()] ?? null;

    const currentIndex = currentKey !== null ? PRAYER_ORDER.indexOf(currentKey) : null;
    const nextIndex    = nextKey    !== null ? PRAYER_ORDER.indexOf(nextKey)    : null;

    return {
      prayers,
      currentIndex: currentIndex === -1 ? null : currentIndex,
      nextIndex:    nextIndex    === -1 ? null : nextIndex,
      isLoading: false,
      hasLocation: true,
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile, isLoading, today]);
}

export function formatCountdown(
  targetMs: number,
): 'passed' | { unit: 'mins'; count: number } | { unit: 'hrs'; hrs: number; mins: number } | { unit: 'days'; count: number } {
  const diff = targetMs - Date.now();
  if (diff <= 0) return 'passed';
  const totalMins = Math.floor(diff / 60_000);
  if (totalMins < 60) return { unit: 'mins', count: totalMins };
  if (totalMins < 24 * 60) {
    const hrs = Math.floor(totalMins / 60);
    const mins = totalMins % 60;
    return { unit: 'hrs', hrs, mins };
  }
  return { unit: 'days', count: Math.round(diff / 86_400_000) };
}
