import { useCallback, useState } from 'react';

// Shows the spinner only for a refresh the user pulled. Tying it to isRefetching
// also shows it for background refetches, and iOS can leave the list pushed down.
export function usePullRefresh(refetch: () => Promise<unknown>) {
  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = useCallback(() => {
    setRefreshing(true);
    refetch().finally(() => setRefreshing(false));
  }, [refetch]);
  return { refreshing, onRefresh };
}
