import { useState } from 'react';

import type { DailySummaryCategory } from '@/types/deed';

import { useDailySummary } from './use-daily-summary';

/**
 * Hands a log form what is already saved for the chosen day, once per day picked, so editing
 * starts from the old entry. Passes null when moving from a filled day to one with no entry.
 */
export function useLoggedEntry(
  dateKey: string,
  categoryId: string | undefined,
  apply: (entry: DailySummaryCategory | null) => void,
) {
  const { data, isSuccess, isFetching } = useDailySummary(dateKey);
  const [syncedDate, setSyncedDate] = useState<string | null>(null);
  const [filled, setFilled] = useState(false);

  if (isSuccess && !isFetching && categoryId && syncedDate !== dateKey) {
    const found = data.categories.find((c) => c.category.id === categoryId);
    const entry = found && (found.value !== null || found.status === 'exempt') ? found : null;
    setSyncedDate(dateKey);
    if (entry) {
      setFilled(true);
      apply(entry);
    } else if (filled) {
      setFilled(false);
      apply(null);
    }
  }
}
