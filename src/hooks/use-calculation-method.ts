import { useEffect, useSyncExternalStore } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { CalculationMethod, Madhab } from 'adhan';

const STORAGE_KEY = '@prayer_calc_method';
const MADHAB_STORAGE_KEY = '@prayer_madhab';
const DEFAULT_METHOD = 'MuslimWorldLeague' as const;

export const CALCULATION_METHODS = {
  MuslimWorldLeague: 'Muslim World League',
  NorthAmerica: 'North America (ISNA)',
  Egyptian: 'Egyptian General Authority',
  Karachi: 'Karachi (UISA)',
  UmmAlQura: 'Umm Al-Qura University',
  Dubai: 'Dubai',
  MoonsightingCommittee: 'Moonsighting Committee',
  Kuwait: 'Kuwait',
  Qatar: 'Qatar',
  Singapore: 'Singapore',
  Turkey: 'Turkey',
  Tehran: 'Tehran',
} as const;

export type CalculationMethodKey = keyof typeof CALCULATION_METHODS;

export type MadhabKey = 'standard' | 'hanafi';

/** Calculation parameters; the madhab only changes when Asr starts. */
export function getCalculationParams(key: CalculationMethodKey, madhab: MadhabKey = 'standard') {
  const params = CalculationMethod[key]();
  params.madhab = madhab === 'hanafi' ? Madhab.Hanafi : Madhab.Shafi;
  return params;
}

type PrayerSettings = { methodKey: CalculationMethodKey; madhab: MadhabKey; isLoaded: boolean };

// One shared copy, so Home, the prayer screen and adhan alerts always agree.
let settings: PrayerSettings = { methodKey: DEFAULT_METHOD, madhab: 'standard', isLoaded: false };
let loading: Promise<PrayerSettings> | null = null;
const listeners = new Set<() => void>();

function update(next: Partial<PrayerSettings>) {
  settings = { ...settings, ...next };
  listeners.forEach((l) => l());
}

/** Reads the saved method and madhab; safe to call outside React (e.g. when scheduling adhan). */
export function loadPrayerSettings(): Promise<PrayerSettings> {
  if (settings.isLoaded) return Promise.resolve(settings);
  loading ??= AsyncStorage.multiGet([STORAGE_KEY, MADHAB_STORAGE_KEY])
    .then(([[, method], [, madhab]]) => {
      update({
        methodKey: method && method in CALCULATION_METHODS ? (method as CalculationMethodKey) : DEFAULT_METHOD,
        madhab: madhab === 'hanafi' ? 'hanafi' : 'standard',
        isLoaded: true,
      });
      return settings;
    })
    .catch(() => {
      update({ isLoaded: true });
      return settings;
    });
  return loading;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useCalculationMethod() {
  const current = useSyncExternalStore(subscribe, () => settings);

  useEffect(() => {
    loadPrayerSettings();
  }, []);

  async function setMethodKey(key: CalculationMethodKey) {
    update({ methodKey: key });
    await AsyncStorage.setItem(STORAGE_KEY, key).catch(() => {});
  }

  async function setMadhab(madhab: MadhabKey) {
    update({ madhab });
    await AsyncStorage.setItem(MADHAB_STORAGE_KEY, madhab).catch(() => {});
  }

  return { ...current, setMethodKey, setMadhab };
}
