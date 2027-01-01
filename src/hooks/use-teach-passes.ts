import { useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY = 'memorize-teach-passes';

export const TEACH_PASSES = [1, 3, 5, 10] as const;
export type TeachPasses = (typeof TEACH_PASSES)[number];

const isPasses = (value: number): value is TeachPasses => TEACH_PASSES.some((passes) => passes === value);

/** How many clean passes of an ayah Teach me asks for, as last chosen, kept on the phone. */
export function useTeachPasses() {
  const [passes, setPasses] = useState<TeachPasses>(3);
  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((saved) => {
        const count = Number(saved);
        if (isPasses(count)) setPasses(count);
      })
      .catch(() => {});
  }, []);
  return [
    passes,
    (next: TeachPasses) => {
      setPasses(next);
      AsyncStorage.setItem(KEY, String(next)).catch(() => {});
    },
  ] as const;
}
