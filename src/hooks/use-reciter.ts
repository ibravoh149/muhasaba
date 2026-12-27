import { useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { DEFAULT_RECITER, isReciter, type ReciterId } from '@/lib/memorize-offline';

const KEY = 'memorize-reciter';

/** The reciter the user last chose to listen to, kept on the phone. */
export function useReciter() {
  const [reciter, setReciter] = useState<ReciterId>(DEFAULT_RECITER);
  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((saved) => {
        const id = Number(saved);
        if (isReciter(id)) setReciter(id);
      })
      .catch(() => {});
  }, []);
  return [
    reciter,
    (next: ReciterId) => {
      setReciter(next);
      AsyncStorage.setItem(KEY, String(next)).catch(() => {});
    },
  ] as const;
}
