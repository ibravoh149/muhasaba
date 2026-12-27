import { AppState, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import { focusManager, type Query, QueryClient } from '@tanstack/react-query';
import type { PersistQueryClientOptions } from '@tanstack/react-query-persist-client';

export const QUERY_CACHE_KEY = 'query-cache-v1';
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      // Kept for a week so the last data the phone saw is there without a connection.
      gcTime: WEEK_MS,
      retry: 1,
    },
  },
});

// Too big for the phone's key-value store, kept elsewhere, or pointless once stale.
const NOT_SAVED = new Set(['quran-page', 'quran-page-saved-arabic', 'mushaf-font', 'library', 'people-search', 'surah-range', 'surah-timings']);

function shouldSave(query: Query): boolean {
  return query.state.status === 'success' && !NOT_SAVED.has(String(query.queryKey[0]));
}

export const persistOptions: Omit<PersistQueryClientOptions, 'queryClient'> = {
  persister: createAsyncStoragePersister({
    storage: AsyncStorage,
    key: QUERY_CACHE_KEY,
    throttleTime: 2000,
  }),
  maxAge: WEEK_MS,
  dehydrateOptions: { shouldDehydrateQuery: shouldSave },
};

// React Query only knows about browser focus; on native, treat coming back to the
// foreground as focus so stale queries refetch.
if (Platform.OS !== 'web') {
  focusManager.setEventListener((handleFocus) => {
    const subscription = AppState.addEventListener('change', (state) => handleFocus(state === 'active'));
    return () => subscription.remove();
  });
}
