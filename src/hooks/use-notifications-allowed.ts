import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import * as Notifications from 'expo-notifications';

/** Whether the phone lets the app notify: null until known, checked again on each return to the app. */
export function useNotificationsAllowed(): boolean | null {
  const [allowed, setAllowed] = useState<boolean | null>(null);

  useEffect(() => {
    let live = true;
    const check = () =>
      Notifications.getPermissionsAsync()
        .then(({ status }) => {
          if (live) setAllowed(status === 'granted');
        })
        .catch(() => {});
    void check();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void check();
    });
    return () => {
      live = false;
      subscription.remove();
    };
  }, []);

  return allowed;
}
