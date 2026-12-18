import { useEffect } from 'react';

import { Redirect, useRouter } from 'expo-router';

import AppTabs from '@/components/app-tabs';
import { useAuth } from '@/context/auth';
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

  if (isLoading) return null;
  if (!hasOnboarded) return <Redirect href="/(onboarding)" />;
  if (!accessToken) return <Redirect href="/(auth)/login" />;
  if (!setupCompleted) return <Redirect href="/(setup)" />;

  return <AppTabs />;
}
