import { useEffect } from 'react';

import * as Notifications from 'expo-notifications';

import { useAuth } from '@/context/auth';
import { api } from '@/lib/api';
import { registerForPushNotifications } from '@/lib/notifications';

export function usePushNotifications() {
  const { accessToken } = useAuth();

  useEffect(() => {
    if (!accessToken) return;

    registerForPushNotifications().catch(() => {});

    const subscription = Notifications.addPushTokenListener((token) => {
      api
        .patch('/users/update-notification-setting', {
          push_notification_token: token.data,
        })
        .catch(() => {});
    });

    return () => subscription.remove();
  }, [accessToken]);
}
