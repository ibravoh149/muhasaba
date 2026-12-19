import { useMemo } from 'react';

import { Coordinates, Prayer, PrayerTimes } from 'adhan';

import { type CalculationMethodKey, getCalculationParams, useCalculationMethod } from './use-calculation-method';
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
  // Today's next prayer, or tomorrow's Fajr once Isha has started.
  next: PrayerEntry | null;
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

/** Prayer times for the user's saved location, calculation method and madhab. */
export function usePrayerTimes(methodOverride?: CalculationMethodKey): PrayerTimesResult {
  const saved = useCalculationMethod();
  const methodKey = methodOverride ?? saved.methodKey;
  const madhab = saved.madhab;
  const { data: profile, isLoading } = useProfile();

  const today = new Date().toDateString();

  const prayerData = useMemo(() => {
    const lat = profile?.location?.latitude;
    const lng = profile?.location?.longitude;
    if (isLoading || lat == null || lng == null) return null;

    const timezone = profile?.location?.timezone
      ?? Intl.DateTimeFormat().resolvedOptions().timeZone;

    const coords = new Coordinates(lat, lng);
    const params = getCalculationParams(methodKey, madhab);
    const times = new PrayerTimes(coords, new Date(today), params);

    const prayers: PrayerEntry[] = [
      { key: 'fajr',    timeMs: times.fajr.getTime(),    displayTime: formatTime(times.fajr, timezone) },
      { key: 'dhuhr',   timeMs: times.dhuhr.getTime(),   displayTime: formatTime(times.dhuhr, timezone) },
      { key: 'asr',     timeMs: times.asr.getTime(),     displayTime: formatTime(times.asr, timezone) },
      { key: 'maghrib', timeMs: times.maghrib.getTime(), displayTime: formatTime(times.maghrib, timezone) },
      { key: 'isha',    timeMs: times.isha.getTime(),    displayTime: formatTime(times.isha, timezone) },
    ];

    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    const tomorrowFajr = new PrayerTimes(coords, tomorrow, params).fajr;
    const nextFajr: PrayerEntry = {
      key: 'fajr',
      timeMs: tomorrowFajr.getTime(),
      displayTime: formatTime(tomorrowFajr, timezone),
    };

    return { prayers, times, nextFajr };
  }, [profile, isLoading, today, methodKey, madhab]);

  if (isLoading) {
    return { prayers: [], currentIndex: null, nextIndex: null, next: null, isLoading: true, hasLocation: false };
  }
  if (!prayerData) {
    return { prayers: [], currentIndex: null, nextIndex: null, next: null, isLoading: false, hasLocation: false };
  }

  const { prayers, times, nextFajr } = prayerData;

  // Computed outside useMemo so they update as prayer windows change during the day
  const currentKey = PRAYER_TO_KEY[times.currentPrayer()] ?? null;
  const currentIndex = currentKey !== null ? PRAYER_ORDER.indexOf(currentKey) : null;
  // Between Fajr and sunrise adhan says the next prayer is Sunrise; Dhuhr is the next salah.
  const upcoming = times.nextPrayer();
  const nextKey = upcoming === Prayer.Sunrise ? 'dhuhr' : (PRAYER_TO_KEY[upcoming] ?? null);
  const nextIndex = nextKey === null ? null : PRAYER_ORDER.indexOf(nextKey);

  return {
    prayers,
    currentIndex: currentIndex === -1 ? null : currentIndex,
    nextIndex,
    next: nextIndex === null ? nextFajr : prayers[nextIndex],
    isLoading: false,
    hasLocation: true,
  };
}

export function formatCountdown(
  targetMs: number,
  nowMs: number = Date.now(),
): 'passed' | { unit: 'mins'; count: number } | { unit: 'hrs'; hrs: number; mins: number } | { unit: 'days'; count: number } {
  const diff = targetMs - nowMs;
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
