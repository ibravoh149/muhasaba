import { useEffect } from 'react';
import { AppState } from 'react-native';
import { useTranslation } from 'react-i18next';
import AsyncStorage from '@react-native-async-storage/async-storage';

import type { PrayerKey } from '@/hooks/use-prayer-times';
import { useProfile } from '@/hooks/use-profile';
import { ADHAN_STORAGE_KEY, topUpAdhanIfNeeded } from '@/lib/notifications';

export function AdhanNotificationManager() {
  const { data: profile } = useProfile();
  const { t } = useTranslation();

  useEffect(() => {
    async function check() {
      const lat = profile?.location?.latitude;
      const lng = profile?.location?.longitude;
      if (!lat || !lng) return;

      const val = await AsyncStorage.getItem(ADHAN_STORAGE_KEY);
      const enabledPrayers: PrayerKey[] = val ? (JSON.parse(val) as PrayerKey[]) : [];
      if (enabledPrayers.length === 0) return;

      await topUpAdhanIfNeeded(
        enabledPrayers,
        { latitude: lat, longitude: lng },
        {
          fajr: t('prayerTimes.fajr'),
          dhuhr: t('prayerTimes.dhuhr'),
          asr: t('prayerTimes.asr'),
          maghrib: t('prayerTimes.maghrib'),
          isha: t('prayerTimes.isha'),
        },
        t('notifications.adhanBody'),
      );
    }

    check().catch(() => {});

    const sub = AppState.addEventListener('change', state => {
      if (state === 'active') check().catch(() => {});
    });

    return () => sub.remove();
  }, [profile, t]);

  return null;
}
