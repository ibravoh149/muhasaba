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

    registerForPushNotifications().catch(() => {});

    // This hands over the native device token, which the server can't send to;
    // a change just means the Expo token needs fetching and saving again.
    const subscription = Notifications.addPushTokenListener(() => {
      registerForPushNotifications().catch(() => {});
    });

    return () => subscription.remove();
  }, [accessToken]);
}
