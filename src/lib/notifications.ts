import { Platform } from 'react-native';

import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';

import { Coordinates, PrayerTimes } from 'adhan';

import { getCalculationParams, loadPrayerSettings } from '@/hooks/use-calculation-method';
import type { PrayerKey } from '@/hooks/use-prayer-times';
import { api } from '@/lib/api';
import type { ProfileResponse } from '@/types/user';

const DAILY_REMINDER_ID = 'daily-reminder';
const ADHAN_PREFIX = 'adhan-';
const ADHAN_CHANNEL_ID = 'adhan';

export const ADHAN_STORAGE_KEY = 'adhan_enabled_prayers';

const PRAYER_GETTERS: Record<PrayerKey, (t: PrayerTimes) => Date> = {
  fajr: t => t.fajr,
  dhuhr: t => t.dhuhr,
  asr: t => t.asr,
  maghrib: t => t.maghrib,
  isha: t => t.isha,
};

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export async function requestNotificationPermission(): Promise<boolean> {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(DAILY_REMINDER_ID, {
      name: 'Daily Reminders',
      importance: AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#208AEF',
    });
  }

  const { status } = await Notifications.requestPermissionsAsync({
    ios: { allowAlert: true, allowBadge: true, allowSound: true },
  });

  return status === 'granted';
}

export async function scheduleDailyReminder(
  hour: number,
  minute: number,
  title: string,
  body: string,
): Promise<void> {
  await Notifications.cancelScheduledNotificationAsync(DAILY_REMINDER_ID).catch(() => {});
  // The server's reminder knows when the day is already logged; two would be one too many.
  if (await serverSendsReminders()) return;

  await Notifications.scheduleNotificationAsync({
    identifier: DAILY_REMINDER_ID,
    content: { title, body, sound: true },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DAILY,
      hour,
      minute,
    },
  });
}

export async function cancelDailyReminder(): Promise<void> {
  await Notifications.cancelScheduledNotificationAsync(DAILY_REMINDER_ID);
}

export async function rescheduleAdhanNotifications(
  enabledPrayers: PrayerKey[],
  coords: { latitude: number; longitude: number },
  prayerNames: Record<PrayerKey, string>,
  notificationBody: string,
): Promise<void> {
  const all = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    all
      .filter(n => n.identifier.startsWith(ADHAN_PREFIX))
      .map(n => Notifications.cancelScheduledNotificationAsync(n.identifier)),
  );

  if (enabledPrayers.length === 0) return;

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(ADHAN_CHANNEL_ID, {
      name: 'Prayer Adhan',
      importance: AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#208AEF',
    });
  }

  // iOS keeps 64 pending alerts in all; the rest are for the daily reminder and the Tahajjud timer.
  const MAX_SLOTS = Platform.OS === 'ios' ? 60 : 49;
  const days = Math.floor(MAX_SLOTS / enabledPrayers.length);
  const adhanCoords = new Coordinates(coords.latitude, coords.longitude);
  const { methodKey, madhab } = await loadPrayerSettings();
  const params = getCalculationParams(methodKey, madhab);
  const now = Date.now();

  for (let i = 0; i < days; i++) {
    const date = new Date();
    date.setDate(date.getDate() + i);
    const times = new PrayerTimes(adhanCoords, date, params);

    for (const key of enabledPrayers) {
      const prayerDate = PRAYER_GETTERS[key](times);
      if (prayerDate.getTime() <= now) continue;

      await Notifications.scheduleNotificationAsync({
        identifier: `${ADHAN_PREFIX}${key}-${date.toISOString().slice(0, 10)}`,
        content: { title: prayerNames[key], body: notificationBody, sound: true },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: prayerDate,
        },
      });
    }
  }
}

export async function topUpAdhanIfNeeded(
  enabledPrayers: PrayerKey[],
  coords: { latitude: number; longitude: number },
  prayerNames: Record<PrayerKey, string>,
  notificationBody: string,
): Promise<void> {
  if (enabledPrayers.length === 0) return;

  const all = await Notifications.getAllScheduledNotificationsAsync();
  const adhanCount = all.filter(n => n.identifier.startsWith(ADHAN_PREFIX)).length;

  if (adhanCount < enabledPrayers.length * 5) {
    await rescheduleAdhanNotifications(enabledPrayers, coords, prayerNames, notificationBody);
  }
}

async function getExpoPushToken(): Promise<string | null> {
  const { status } = await Notifications.getPermissionsAsync();
  if (status !== 'granted') return null;

  const projectId = Constants.expoConfig?.extra?.eas?.projectId as string | undefined;
  const token = await Notifications.getExpoPushTokenAsync({ projectId });
  return token.data;
}

export async function registerForPushNotifications(): Promise<void> {
  const token = await getExpoPushToken();
  if (!token) return;

  await api.patch('/users/update-notification-setting', {
    push_notification_token: token,
  });
  if (await serverSendsReminders()) await cancelDailyReminder().catch(() => {});
}

/** True when the server has what it needs to push this phone its daily reminder. */
async function serverSendsReminders(): Promise<boolean> {
  try {
    const token = await getExpoPushToken();
    if (!token) return false;
    const { data } = await api.get<ProfileResponse>('/users/profile');
    return (
      !!(data.device_timezone || data.location?.timezone) &&
      data.notification?.has_subscribed_for_push_notification === true &&
      (data.notification.push_notification_tokens ?? []).includes(token)
    );
  } catch {
    return false;
  }
}

// Before logging out, so this device stops getting the account's pushes.
export async function unregisterPushToken(): Promise<void> {
  const token = await getExpoPushToken();
  if (!token) return;

  await api.patch('/users/remove-push-token', { push_notification_token: token });
}
