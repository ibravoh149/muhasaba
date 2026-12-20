import { Image, type ImageRequireSource, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Ionicons } from '@expo/vector-icons';

import { PressableScale } from '@/components/motion';
import { ProgressBar } from '@/components/progress-bar';
import { ThemedText } from '@/components/themed-text';
import { BorderRadius, Fonts, FontSizes, Palette, Spacing } from '@/constants/theme';
import { flipInRtl } from '@/lib/rtl';

export type CreatedChallengeStatus = 'active' | 'not_started' | 'draft' | 'ended';

export interface CreatedChallengeItem {
  id: string;
  image: ImageRequireSource;
  title: string;
  subtitle: string;
  // e.g. 'Started Dec 12 · 6 days left'
  meta: string;
  code?: string;
  status: CreatedChallengeStatus;
  // People waiting for the creator to let them in.
  requests: number;
}

const STATUS_I18N_KEY: Record<CreatedChallengeStatus, string> = {
  active: 'challenges.statusActive',
  not_started: 'challenges.statusNotStarted',
  draft: 'challenges.statusDraft',
  ended: 'challenges.statusEnded',
};

export function CreatedChallengeListItem({
  item,
  onPress,
}: Readonly<{
  item: CreatedChallengeItem;
  onPress?: () => void;
}>) {
  const { t } = useTranslation();

  return (
    <PressableScale style={styles.card} onPress={onPress} accessibilityRole="button">
      <View style={styles.headerRow}>
        <Image source={item.image} style={styles.image} />
        <View style={styles.content}>
          <ThemedText style={styles.title} numberOfLines={1}>{item.title}</ThemedText>
          <ThemedText style={styles.meta} numberOfLines={1}>{item.subtitle}</ThemedText>
        </View>
        <View style={[styles.pill, item.status !== 'active' && styles.pillQuiet]}>
          <ThemedText style={[styles.pillText, item.status !== 'active' && styles.pillTextQuiet]}>
            {t(STATUS_I18N_KEY[item.status])}
          </ThemedText>
        </View>
      </View>

      <View style={styles.progressRow}>
        <ThemedText style={[styles.meta, styles.grow]} numberOfLines={1}>{item.meta}</ThemedText>
        {item.code && item.status !== 'draft' ? (
          <ThemedText style={styles.meta}>{t('challengeLeaderboard.code', { code: item.code })}</ThemedText>
        ) : null}
      </View>

      {item.requests > 0 ? (
        <View style={styles.requestsRow}>
          <Ionicons name="person-add-outline" size={13} color={Palette.accent} />
          <ThemedText style={styles.requestsText}>
            {t('challenges.requestsWaiting', { count: item.requests })}
          </ThemedText>
        </View>
      ) : null}
    </PressableScale>
  );
}

export interface ActiveChallengeItem {
  id: string;
  image: ImageRequireSource;
  title: string;
  completed: boolean;
  createdByMe?: boolean;
  // in-progress fields
  currentDay?: number;
  totalDays?: number;
  progressPct?: number;
  daysHit?: number;
  daysScheduled?: number;
  daysLeft?: number;
  // completed fields
  completedDate?: string;
  // Replaces the 'Day X of Y' line, e.g. before the challenge starts.
  subtitle?: string;
}

export function ChallengeListItem({
  item,
  onPress,
}: Readonly<{
  item: ActiveChallengeItem;
  onPress?: () => void;
}>) {
  const { t } = useTranslation();

  const subtitle =
    item.subtitle ??
    (item.completed
      ? t('challenges.completedOnLabel', { date: item.completedDate })
      : [
          t('challenges.dayOfLabel', { day: item.currentDay, total: item.totalDays }),
          item.daysLeft == null ? null : t('challenges.daysLeft', { count: item.daysLeft }),
        ]
          .filter(Boolean)
          .join(' · '));
  const showProgress = !item.completed && item.progressPct != null;

  return (
    <PressableScale style={styles.card} onPress={onPress} accessibilityRole="button">
      <View style={styles.headerRow}>
        <Image source={item.image} style={styles.image} />
        <View style={styles.content}>
          <ThemedText style={styles.title} numberOfLines={1}>{item.title}</ThemedText>
          <ThemedText style={styles.meta} numberOfLines={1}>{subtitle}</ThemedText>
        </View>
        {item.completed ? (
          <View style={styles.checkCircle}>
            <Ionicons name="checkmark" size={14} color={Palette.primaryShade3} />
          </View>
        ) : (
          <Ionicons name="chevron-forward" size={16} color={Palette.base500} style={flipInRtl} />
        )}
      </View>

      {showProgress ? (
        <View style={styles.progressBlock}>
          <ProgressBar progress={item.progressPct ?? 0} height={4} fillColor={Palette.primaryShade3} />
          <View style={styles.progressRow}>
            <ThemedText style={styles.meta}>
              {item.daysScheduled
                ? t('challengeLeaderboard.daysDone', { completed: item.daysHit ?? 0, total: item.daysScheduled })
                : ''}
            </ThemedText>
            <ThemedText style={styles.pctText}>{item.progressPct}%</ThemedText>
          </View>
        </View>
      ) : null}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Palette.primaryShade1,
    borderRadius: BorderRadius.lg,
    paddingHorizontal: Spacing.md - 2,
    paddingVertical: Spacing.sm + 4,
    gap: Spacing.sm,
  },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  image: { width: 42, height: 42, borderRadius: BorderRadius.full },
  content: { flex: 1 },
  grow: { flex: 1 },
  title: { fontFamily: Fonts.semiBold, fontSize: 15, lineHeight: 20, color: Palette.white },
  meta: { fontFamily: Fonts.regular, fontSize: FontSizes.xs, lineHeight: 16, color: Palette.base400 },

  progressBlock: { gap: Spacing.xs },
  progressRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.sm },
  pctText: { fontFamily: Fonts.semiBold, fontSize: FontSizes.xs, lineHeight: 16, color: Palette.white },

  checkCircle: {
    width: 26,
    height: 26,
    borderRadius: BorderRadius.full,
    borderWidth: 1.5,
    borderColor: Palette.primaryShade3,
    alignItems: 'center',
    justifyContent: 'center',
  },

  pill: {
    backgroundColor: Palette.secondaryTint,
    borderRadius: BorderRadius.full,
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: Spacing.xs,
  },
  pillQuiet: { backgroundColor: 'transparent', borderWidth: 1, borderColor: Palette.base700 },
  pillText: { fontFamily: Fonts.semiBold, fontSize: FontSizes.xs, color: Palette.primaryShade3 },
  pillTextQuiet: { color: Palette.base400 },

  requestsRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs },
  requestsText: { fontFamily: Fonts.medium, fontSize: FontSizes.xs, lineHeight: 16, color: Palette.accent },
});
