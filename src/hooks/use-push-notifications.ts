import { useEffect } from 'react';

import * as Notifications from 'expo-notifications';

import { useAuth } from '@/context/auth';
import { useRefreshInboxOnPush } from '@/hooks/use-inbox';
import { registerForPushNotifications } from '@/lib/notifications';

export function usePushNotifications() {
  const { accessToken } = useAuth();
  useRefreshInboxOnPush(!!accessToken);

  useEffect(() => {
    if (!accessToken) return;

    let lastDeviceToken: string | null = null;
    let registering = false;

    async function register() {
      if (registering) return;
      registering = true;
      try {
        await registerForPushNotifications();
      } catch {
        // Tried again on the next launch.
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

    return () => subscription.remove();
  }, [accessToken]);
}
