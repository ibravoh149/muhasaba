import { useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { CalculationMethod } from 'adhan';

const STORAGE_KEY = '@prayer_calc_method';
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

export function getCalculationParams(key: CalculationMethodKey) {
  return CalculationMethod[key]();
}

export function useCalculationMethod() {
  const [methodKeyState, setMethodKeyState] = useState<CalculationMethodKey>(DEFAULT_METHOD);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then(val => {
        if (val && val in CALCULATION_METHODS) {
          setMethodKeyState(val as CalculationMethodKey);
        }
      })
      .catch(() => {})
      .finally(() => setIsLoaded(true));
  }, []);

  async function setMethodKey(key: CalculationMethodKey) {
    setMethodKeyState(key);
    await AsyncStorage.setItem(STORAGE_KEY, key).catch(() => {});
  }

  return { methodKey: methodKeyState, setMethodKey, isLoaded };
}
