import { useEffect } from 'react';
import { AppState } from 'react-native';

import * as Notifications from 'expo-notifications';

import { useAuth } from '@/context/auth';
import { useRefreshInboxOnPush } from '@/hooks/use-inbox';
import { useServerReachable } from '@/lib/connection';
import { registerForPushNotifications } from '@/lib/notifications';

export function usePushNotifications() {
  const { accessToken } = useAuth();
  useRefreshInboxOnPush(!!accessToken);
  // Opened without a connection, registering fails; it runs again once the server answers.
  const reachable = useServerReachable();

  useEffect(() => {
    if (!accessToken || !reachable) return;

    let lastDeviceToken: string | null = null;
    let registering = false;
    let registered = false;

    async function register() {
      if (registering) return;
      registering = true;
      try {
        registered = await registerForPushNotifications();
      } catch {
        // Tried again on the next launch or reconnect.
      } finally {
        registering = false;
      }
    }

    void register();

    // Fetching the Expo token makes the phone announce its device token again, so
    // only a token we have not seen before is a reason to register once more.
    // Without this check each registration starts further ones, without end.
    const subscription = Notifications.addPushTokenListener((token) => {
      const value = typeof token.data === 'string' ? token.data : JSON.stringify(token.data);
      const isFirst = lastDeviceToken === null;
      if (value === lastDeviceToken) return;
      lastDeviceToken = value;
      if (!isFirst) void register();
    });

    // Allowed in the phone's settings while the app was in the background: register on return.
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active' && !registered) void register();
    });

    return () => {
      subscription.remove();
      appState.remove();
    };
  }, [accessToken, reachable]);
}
