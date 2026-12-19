import { useEffect, useState } from 'react';
import { ActivityIndicator, AppState, Pressable, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useSegments } from 'expo-router';

import { Ionicons } from '@expo/vector-icons';

import { ThemedText } from '@/components/themed-text';
import { BorderRadius, Fonts, FontSizes, Palette, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/auth';
import { checkConnection, useServerReachable } from '@/lib/connection';
import { usePendingCheckinCount } from '@/lib/pending-checkins';
import { usePendingLogCount } from '@/lib/pending-logs';

const RECHECK_MS = 10_000;
// Sits just under the header row so screen titles and back buttons stay usable.
const BELOW_HEADER = 56;
// The main tabs have no header row, so there it floats above the tab bar instead.
const ABOVE_TAB_BAR = 64;

/** A small pill at the top of every screen while the server can't be reached. */
export function OfflineBanner() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const reachable = useServerReachable();
  const { isOffline } = useAuth();
  const [checking, setChecking] = useState(false);
  const onTabs = useSegments()[0] === '(tabs)';
  const waiting = usePendingLogCount() + usePendingCheckinCount();
  const label = waiting > 0 ? t('offline.bannerWaiting', { count: waiting }) : t('offline.banner');

  useEffect(() => {
    if (reachable) return;
    const id = setInterval(() => void checkConnection(), RECHECK_MS);
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') void checkConnection();
    });
    return () => {
      clearInterval(id);
      sub.remove();
    };
  }, [reachable]);

  // The startup screen already says it when the app could not even sign in.
  if (reachable || isOffline) return null;

  async function retry() {
    setChecking(true);
    await checkConnection();
    setChecking(false);
  }

  return (
    <Pressable
      style={[styles.pill, onTabs ? { bottom: insets.bottom + ABOVE_TAB_BAR } : { top: insets.top + BELOW_HEADER }]}
      onPress={retry}
      disabled={checking}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      {checking ? (
        <ActivityIndicator size="small" color={Palette.white} />
      ) : (
        <Ionicons name="cloud-offline-outline" size={16} color={Palette.white} />
      )}
      <ThemedText style={styles.text}>{label}</ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pill: {
    position: 'absolute',
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.full,
    backgroundColor: Palette.base700,
    borderWidth: 1,
    borderColor: Palette.base600,
  },
  text: {
    fontFamily: Fonts.medium,
    fontSize: FontSizes.sm,
    color: Palette.white,
  },
});
