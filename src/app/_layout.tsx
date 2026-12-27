import { useEffect, useRef } from 'react';
import { AppState, Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import { useFonts } from 'expo-font';
import * as Notifications from 'expo-notifications';
import { DarkTheme, type ErrorBoundaryProps, Stack, ThemeProvider, useRouter, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';

import { Ionicons } from '@expo/vector-icons';
import {
  DMSans_400Regular,
  DMSans_400Regular_Italic,
  DMSans_500Medium,
  DMSans_600SemiBold,
  DMSans_700Bold,
} from '@expo-google-fonts/dm-sans';
import { MadimiOne_400Regular } from '@expo-google-fonts/madimi-one';
import { Orbitron_700Bold } from '@expo-google-fonts/orbitron';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';

import { AdhanNotificationManager } from '@/components/adhan-notification-manager';
import { AnimatedSplashOverlay } from '@/components/animated-icon';
import { FloatingTimerBar } from '@/components/floating-timer-bar';
import { OfflineBanner } from '@/components/offline-banner';
import { ThemedText } from '@/components/themed-text';
import { STACK_ANIMATION } from '@/constants/motion';
import { BorderRadius, Fonts, FontSizes, LineHeights, Palette, Spacing } from '@/constants/theme';
import { AuthProvider, useAuth } from '@/context/auth';
import { LanguageProvider } from '@/context/language';
import { QuranSessionProvider } from '@/context/quran-session-context';
import { TahajjudTimerProvider } from '@/context/tahajjud-timer-context';
import { useDeviceTimezone } from '@/hooks/use-device-timezone';
import { usePushNotifications } from '@/hooks/use-push-notifications';
import i18n from '@/i18n';
import { useServerReachable } from '@/lib/connection';
import { flushPendingCheckins, usePendingCheckinCount } from '@/lib/pending-checkins';
import { flushPendingLogs, usePendingLogCount } from '@/lib/pending-logs';
import { persistOptions, queryClient } from '@/lib/query-client';
import type { UserDeedConfig } from '@/types/deed';

SplashScreen.preventAutoHideAsync();

function PushNotificationRegistrar() {
  usePushNotifications();
  useDeviceTimezone();
  return null;
}

function NotificationDeepLinker() {
  const response = Notifications.useLastNotificationResponse();
  const router = useRouter();
  const { accessToken } = useAuth();
  const handled = useRef<string | null>(null);
  // Opened from a notification, the app first passes through its sign-in check, and that
  // redirect to Home would replace a screen opened before it. So wait until it has landed.
  const segments = useSegments();
  const group = segments[0];
  const onPractice = useRef(false);
  useEffect(() => {
    onPractice.current = (segments as string[]).includes('memorize-practice');
  });
  const landed = group === '(tabs)' || group === '(screens)' || group === '(questionnaire)' || group === '(goal-config)';

  useEffect(() => {
    if (!response || !accessToken || !landed) return;
    const notif = response.notification;
    const key = `${notif.request.identifier}-${notif.date}`;
    if (key === handled.current) return;
    handled.current = key;
    const pushType = (notif.request.content.data as { type?: string } | null)?.type;
    if (notif.request.identifier === 'daily-reminder' || pushType === 'daily_reminder') {
      router.push('/(screens)/daily-check');
      return;
    }
    // Challenge pushes carry the challenge to open, except "deleted": it's gone, so
    // the Challenges tab is the closest thing to show.
    const data = notif.request.content.data as {
      type?: string;
      challenge_id?: string;
      set?: string;
      config_id?: string;
      surah?: number;
      from?: number;
      to?: number;
    } | null;
    if (data?.type === 'memorize_practice' && data.surah) {
      // Coming back to the app with the practice still open: it is already where it was left.
      if (!onPractice.current) {
        router.push({
          pathname: '/(screens)/memorize-practice',
          params: { surah: String(data.surah), from: String(data.from), to: String(data.to) },
        });
      }
      return;
    }
    if (data?.type === 'adhkar_reminder' && data.set) {
      router.push({ pathname: '/(screens)/adhkar-reader', params: { set: data.set } });
      return;
    }
    if (data?.type === 'kinship_reminder' && data.config_id) {
      // A reminder for a goal this account no longer has (removed, or another account's).
      const goals = queryClient.getQueryData<UserDeedConfig[]>(['user-deed-configs']);
      if (goals && !goals.some((g) => g.id === data.config_id)) router.push('/(tabs)/goals');
      else router.push(`/(questionnaire)/${data.config_id}?categoryKey=kinship`);
      return;
    }
    if (data?.type === 'challenge_deleted') {
      router.push('/(tabs)/challenge');
    } else if (data?.type?.startsWith('challenge_') && data.challenge_id) {
      router.push({ pathname: '/(screens)/challenge-detail', params: { id: data.challenge_id } });
    }
  }, [response, accessToken, landed, router]);

  return null;
}

const RETRY_WAITING_MS = 60_000;

/** Sends what was logged offline, then refreshes what is on screen, whenever the server is reachable again. */
function SyncOnReconnect() {
  const reachable = useServerReachable();
  const { accessToken } = useAuth();

  const waiting = usePendingLogCount() + usePendingCheckinCount();

  useEffect(() => {
    if (!reachable || !accessToken) return;
    let cancelled = false;
    flushPendingLogs()
      .then(() => flushPendingCheckins())
      .then(() => {
        if (!cancelled) void queryClient.invalidateQueries();
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [reachable, accessToken]);

  // A send can stop while the server is answering but failing. Nothing else would start it
  // again, so while anything is waiting it is tried each minute and when the app comes back.
  useEffect(() => {
    if (!reachable || !accessToken || waiting === 0) return;
    const retry = () => {
      flushPendingLogs()
        .then(async (sent) => {
          await flushPendingCheckins();
          if (sent > 0) void queryClient.invalidateQueries();
        })
        .catch(() => {});
    };
    const id = setInterval(retry, RETRY_WAITING_MS);
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') retry();
    });
    return () => {
      clearInterval(id);
      sub.remove();
    };
  }, [reachable, accessToken, waiting]);

  return null;
}

function SplashController({ fontsLoaded }: Readonly<{ fontsLoaded: boolean }>) {
  const { isLoading } = useAuth();
  const ready = !isLoading && fontsLoaded;

  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;
  return <AnimatedSplashOverlay />;
}

function OfflineGate({ children }: Readonly<{ children: React.ReactNode }>) {
  const { isOffline, retryRestore } = useAuth();
  const { t } = useTranslation();

  if (!isOffline) return <>{children}</>;

  return (
    <SafeAreaView style={styles.offlineRoot} edges={['top', 'bottom']}>
      <Ionicons name="cloud-offline-outline" size={56} color={Palette.base500} />
      <ThemedText style={styles.offlineTitle}>{t('offline.title')}</ThemedText>
      <ThemedText style={styles.offlineHint}>{t('offline.hint')}</ThemedText>
      <Pressable style={styles.retryBtn} onPress={retryRestore}>
        <ThemedText style={styles.retryLabel}>{t('offline.retry')}</ThemedText>
      </Pressable>
    </SafeAreaView>
  );
}

// The app is dark only, whatever the phone is set to.
const APP_THEME = {
  ...DarkTheme,
  colors: { ...DarkTheme.colors, background: Palette.background, card: Palette.background },
};

/** Shown by the router instead of a blank screen when a screen crashes while rendering. */
export function ErrorBoundary({ retry }: ErrorBoundaryProps) {
  return (
    <View style={styles.crash}>
      <ThemedText style={styles.crashTitle}>{i18n.t('errors.crashTitle')}</ThemedText>
      <ThemedText style={styles.crashBody}>{i18n.t('errors.crashBody')}</ThemedText>
      <Pressable style={styles.retryBtn} onPress={retry} accessibilityRole="button">
        <ThemedText style={styles.retryLabel}>{i18n.t('common.retry')}</ThemedText>
      </Pressable>
    </View>
  );
}

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    DMSans_400Regular,
    DMSans_400Regular_Italic,
    DMSans_500Medium,
    DMSans_600SemiBold,
    DMSans_700Bold,
    MadimiOne_400Regular,
    Orbitron_700Bold,
    AmiriQuran: require('../../assets/fonts/AmiriQuran.ttf'),
  });

  // Keep the splash up until fonts load: text measured with the fallback font gets
  // clipped on Android once the wider custom font replaces it.
  if (!fontsLoaded) return null;

  return (
    <PersistQueryClientProvider client={queryClient} persistOptions={persistOptions}>
      <SafeAreaProvider>
        <GestureHandlerRootView style={{ flex: 1 }}>
          <ThemeProvider value={APP_THEME}>
            <LanguageProvider>
              <AuthProvider>
                <TahajjudTimerProvider>
                  <QuranSessionProvider>
                    <PushNotificationRegistrar />
                    <NotificationDeepLinker />
                    <SyncOnReconnect />
                    <AdhanNotificationManager />
                    <SplashController fontsLoaded={fontsLoaded} />
                    <OfflineGate>
                      <Stack screenOptions={{ headerShown: false, animation: STACK_ANIMATION }} />
                    </OfflineGate>
                    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
                      <FloatingTimerBar />
                      <OfflineBanner />
                    </View>
                  </QuranSessionProvider>
                </TahajjudTimerProvider>
              </AuthProvider>
            </LanguageProvider>
          </ThemeProvider>
        </GestureHandlerRootView>
      </SafeAreaProvider>
    </PersistQueryClientProvider>
  );
}

const styles = StyleSheet.create({
  offlineRoot: {
    flex: 1,
    backgroundColor: Palette.background,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.xl,
  },
  offlineTitle: {
    fontFamily: Fonts.bold,
    fontSize: FontSizes.lg,
    color: Palette.white,
    textAlign: 'center',
  },
  offlineHint: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.sm,
    color: Palette.base400,
    textAlign: 'center',
    lineHeight: LineHeights.sm * 1.5,
  },
  crash: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.md,
    padding: Spacing.xl,
    backgroundColor: Palette.background,
  },
  crashTitle: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.lg,
    color: Palette.white,
    textAlign: 'center',
  },
  crashBody: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.sm,
    color: Palette.base400,
    textAlign: 'center',
  },
  retryBtn: {
    marginTop: Spacing.sm,
    backgroundColor: Palette.primary,
    borderRadius: BorderRadius.full,
    paddingVertical: 14,
    paddingHorizontal: Spacing.xl,
  },
  retryLabel: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.md,
    color: Palette.white,
  },
});
