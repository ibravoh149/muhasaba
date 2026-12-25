import { useEffect } from 'react';
import { AppState } from 'react-native';

import { getCalendars } from 'expo-localization';

import { useAuth } from '@/context/auth';
import { api } from '@/lib/api';
import { useServerReachable } from '@/lib/connection';
import { queryClient } from '@/lib/query-client';
import type { ProfileResponse } from '@/types/user';

// What the server works out from the user's day.
const DAY_QUERIES = ['user-deed-configs', 'daily-summary', 'heatmap', 'kinship'];

/** Tells the server the phone's timezone, so the user's day and reminders follow the phone. */
export function useDeviceTimezone() {
  const { accessToken } = useAuth();
  const reachable = useServerReachable();

  useEffect(() => {
    if (!accessToken || !reachable) return;

    let known: string | null = null;
    let busy = false;

    async function sync() {
      const zone = getCalendars()[0]?.timeZone;
      if (!zone || zone === known || busy) return;
      busy = true;
      try {
        const profile = await queryClient.fetchQuery({
          queryKey: ['profile'],
          queryFn: () => api.get<ProfileResponse>('/users/profile').then((r) => r.data),
        });
        if (profile.device_timezone !== zone) {
          await api.patch('/users/profile', { device_timezone: zone });
          void queryClient.invalidateQueries({ queryKey: ['profile'] });
          for (const key of DAY_QUERIES) void queryClient.invalidateQueries({ queryKey: [key] });
        }
        known = zone;
      } catch {
        // Tried again the next time the app comes to the front.
      } finally {
        busy = false;
      }
    }

    void sync();
    // The zone changes while the app is in the background: a flight, or a clock change in Settings.
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void sync();
    });
    return () => subscription.remove();
  }, [accessToken, reachable]);
}
