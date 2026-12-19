import { Image, type ImageRequireSource, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Ionicons } from '@expo/vector-icons';

import { PressableScale } from '@/components/motion';
import { ProgressBar } from '@/components/progress-bar';
import { ThemedText } from '@/components/themed-text';
import { BorderRadius, Fonts, FontSizes, Palette, Spacing } from '@/constants/theme';
import { flipInRtl } from '@/lib/rtl';

export type CreatedChallengeStatus = 'active' | 'not_started' | 'draft';

export interface CreatedChallengeItem {
  id: string;
  image: ImageRequireSource;
  title: string;
  participants: number;
  status: CreatedChallengeStatus;
}

const STATUS_I18N_KEY: Record<CreatedChallengeStatus, string> = {
  active: 'challenges.statusActive',
  not_started: 'challenges.statusNotStarted',
  draft: 'challenges.statusDraft',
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
    <PressableScale style={styles.container} onPress={onPress}>
      <Image source={item.image} style={styles.image} />

      <View style={styles.content}>
        <ThemedText style={styles.title} numberOfLines={1}>{item.title}</ThemedText>
        <ThemedText style={styles.subtitle}>
          {t('challenges.participantsCount', { count: item.participants })}
        </ThemedText>
      </View>

      <View style={[styles.statusBadge, styles[`status_${item.status}`]]}>
        <ThemedText style={[styles.statusText, styles[`statusText_${item.status}`]]}>
          {t(STATUS_I18N_KEY[item.status])}
        </ThemedText>
      </View>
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

  return (
    <PressableScale style={styles.container} onPress={onPress}>
      {/* Thumbnail */}
      <View style={styles.imageWrap}>
        <Image source={item.image} style={styles.image} />
        {item.createdByMe && (
          <View style={styles.createdBadge}>
            <ThemedText style={styles.createdBadgeText}>{t('challenges.createdByMeLabel')}</ThemedText>
          </View>
        )}
      </View>

      {/* Content */}
      <View style={styles.content}>
        <ThemedText style={styles.title} numberOfLines={1}>{item.title}</ThemedText>
        <ThemedText style={styles.subtitle}>
          {item.subtitle ??
            (item.completed
              ? t('challenges.completedOnLabel', { date: item.completedDate })
              : t('challenges.dayOfLabel', { day: item.currentDay, total: item.totalDays }))}
        </ThemedText>
        {!item.completed && item.progressPct != null && (
          <View style={styles.progressRow}>
            <ProgressBar progress={item.progressPct} height={3} fillColor={Palette.primaryShade3} />
          </View>
        )}
      </View>

      {/* Right indicator */}
      <View style={styles.indicator}>
        {item.completed ? (
          <View style={styles.checkCircle}>
            <Ionicons name="checkmark" size={14} color={Palette.primaryShade3} />
          </View>
        ) : (
          <View style={styles.rightInfo}>
            <ThemedText style={styles.pctText}>{item.progressPct}%</ThemedText>
            <Ionicons name="chevron-forward" size={16} color={Palette.base500} style={flipInRtl} />
          </View>
        )}
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Palette.primaryShade1,
    borderRadius: BorderRadius.lg,
    padding: Spacing.sm + 4,
    gap: Spacing.sm,
  },

  imageWrap: {
    position: 'relative',
  },
  image: {
    width: 60,
    height: 60,
    borderRadius: BorderRadius.md,
  },
  createdBadge: {
    position: 'absolute',
    top: 0,
    left: 0,
    backgroundColor: Palette.primary,
    borderRadius: BorderRadius.sm,
    paddingVertical: 2,
    paddingHorizontal: 5,
  },
  createdBadgeText: {
    fontFamily: Fonts.medium,
    fontSize: 9,
    color: Palette.white,
  },

  content: {
    flex: 1,
    gap: 3,
  },
  title: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.sm,
    color: Palette.white,
  },
  subtitle: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.xs,
    color: Palette.base400,
  },
  progressRow: {
    marginTop: 4,
  },

  indicator: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkCircle: {
    width: 28,
    height: 28,
    borderRadius: BorderRadius.full,
    borderWidth: 1.5,
    borderColor: Palette.primaryShade3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rightInfo: {
    alignItems: 'center',
    gap: 2,
  },
  pctText: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.xs,
    color: Palette.base300,
  },

  // ── Created challenge status badges ──
  statusBadge: {
    borderRadius: BorderRadius.full,
    paddingVertical: 5,
    paddingHorizontal: Spacing.sm,
  },
  status_active: {
    backgroundColor: 'rgba(63, 163, 158, 0.12)',
  },
  status_not_started: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: Palette.base600,
  },
  status_draft: {
    backgroundColor: Palette.secondaryTint,
  },
  statusText: {
    fontFamily: Fonts.medium,
    fontSize: FontSizes.xs,
  },
  statusText_active: {
    color: Palette.primaryShade3,
  },
  statusText_not_started: {
    color: Palette.base400,
  },
  statusText_draft: {
    color: Palette.base500,
  },
});
