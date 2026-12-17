import { useEffect, useRef, useState } from 'react';
import { Alert, Linking } from 'react-native';
import { useTranslation } from 'react-i18next';
import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  ADHAN_STORAGE_KEY,
  requestNotificationPermission,
  rescheduleAdhanNotifications,
} from '@/lib/notifications';

import type { PrayerKey } from './use-prayer-times';
import { useProfile } from './use-profile';

export function useAdhanSettings() {
  const [enabled, setEnabled] = useState<PrayerKey[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);
  const { data: profile } = useProfile();
  const { t } = useTranslation();

  useEffect(() => {
    AsyncStorage.getItem(ADHAN_STORAGE_KEY)
      .then(val => {
        if (val) setEnabled(JSON.parse(val) as PrayerKey[]);
      })
      .catch(() => {})
      .finally(() => setIsLoaded(true));
  }, []);

  // Alerts are scheduled from coordinates, so a changed location needs a fresh schedule.
  const coordsKey = `${profile?.location?.latitude ?? ''},${profile?.location?.longitude ?? ''}`;
  const lastCoords = useRef<string | null>(null);
  useEffect(() => {
    if (!isLoaded || coordsKey === ',') return;
    const changed = lastCoords.current !== null && lastCoords.current !== coordsKey;
    lastCoords.current = coordsKey;
    if (changed) reschedule();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [coordsKey, isLoaded]);

  function prayerNames(): Record<PrayerKey, string> {
    return {
      fajr: t('prayerTimes.fajr'),
      dhuhr: t('prayerTimes.dhuhr'),
      asr: t('prayerTimes.asr'),
      maghrib: t('prayerTimes.maghrib'),
      isha: t('prayerTimes.isha'),
    };
  }

  async function togglePrayer(key: PrayerKey): Promise<void> {
    const isEnabling = !enabled.includes(key);

    if (isEnabling) {
      const granted = await requestNotificationPermission();
      if (!granted) {
        Alert.alert(
          t('notifications.permissionRequired'),
          t('notifications.permissionMessage'),
          [
            { text: t('common.cancel'), style: 'cancel' },
            { text: t('setup.openSettings'), onPress: () => Linking.openSettings() },
          ],
        );
        return;
      }
    }

    const next = isEnabling
      ? [...enabled, key]
      : enabled.filter(k => k !== key);

    setEnabled(next);
    await AsyncStorage.setItem(ADHAN_STORAGE_KEY, JSON.stringify(next)).catch(() => {});

    await reschedule(next);
  }

  /** Rebuilds the scheduled adhan alerts, e.g. after the method, madhab or location changes. */
  async function reschedule(prayers: PrayerKey[] = enabled): Promise<void> {
    const lat = profile?.location?.latitude;
    const lng = profile?.location?.longitude;
    if (!lat || !lng) return;

    await rescheduleAdhanNotifications(
      prayers,
      { latitude: lat, longitude: lng },
      prayerNames(),
      t('notifications.adhanBody'),
    ).catch(() => {});
  }

  return {
    enabled,
    isEnabled: (key: PrayerKey) => enabled.includes(key),
    togglePrayer,
    reschedule,
    isLoaded,
  };
}
