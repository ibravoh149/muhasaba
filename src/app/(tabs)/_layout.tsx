import { useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { Redirect, useRouter } from 'expo-router';

import AppTabs from '@/components/app-tabs';
import { useAuth } from '@/context/auth';
import { RETURN_TO_SETTINGS_KEY } from '@/context/language';
import { takeJoinCode } from '@/lib/pending-join';

export default function TabsLayout() {
  const { accessToken, isLoading, hasOnboarded, setupCompleted } = useAuth();
  const router = useRouter();
  const ready = !isLoading && hasOnboarded && !!accessToken && setupCompleted;

  // A share link opened before signing in: go to its challenge now.
  useEffect(() => {
    if (!ready) return;
    takeJoinCode()
      .then((code) => {
        if (code) router.push({ pathname: '/join/[code]', params: { code } });
      })
      .catch(() => {});
  }, [ready, router]);

  // The language was changed in Settings and the app reloaded for the new direction.
  useEffect(() => {
    if (!ready) return;
    AsyncStorage.getItem(RETURN_TO_SETTINGS_KEY)
      .then((flag) => {
        if (!flag) return;
        AsyncStorage.removeItem(RETURN_TO_SETTINGS_KEY).catch(() => {});
        router.navigate('/(tabs)/settings');
      })
      .catch(() => {});
  }, [ready, router]);

  if (isLoading) return null;
  if (!hasOnboarded) return <Redirect href="/(onboarding)" />;
  if (!accessToken) return <Redirect href="/(auth)/login" />;
  if (!setupCompleted) return <Redirect href="/(setup)" />;

  return <AppTabs />;
}
