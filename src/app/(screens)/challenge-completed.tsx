import { ScrollView, Share, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Image } from 'expo-image';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';

import { Ionicons } from '@expo/vector-icons';

import { ThemedButton } from '@/components/themed-button';
import { ThemedText } from '@/components/themed-text';
import {
  BorderRadius,
  Fonts,
  FontSizes,
  Palette,
  Spacing,
} from '@/constants/theme';

// ─── Mock data ────────────────────────────────────────────────────────────────

const TROPHY_IMAGE = require('@/assets/images/golden-cup.png');

type CompletedData = {
  id: string;
  title: string;
  code: string;
  completedDate: string;
  rank: number;
  totalParticipants: number;
  daysCompleted: number;
  duration: number;
};

const MOCK: Record<string, CompletedData> = {
  '1': {
    id: '1',
    title: '30-Days Fajr Consistency',
    code: 'SALAT-356',
    completedDate: 'Aug 14, 2026',
    rank: 3,
    totalParticipants: 50,
    daysCompleted: 30,
    duration: 30,
  },
};

// ─── Rank badge ───────────────────────────────────────────────────────────────

const RANK_COLORS: Record<number, string> = {
  1: '#F5CB10',
  2: '#99A1AF',
  3: '#DC8233',
};

function RankBadge({ rank }: Readonly<{ rank: number }>) {
  const { t } = useTranslation();
  const color = RANK_COLORS[rank] ?? Palette.primaryShade3;
  return (
    <View style={[styles.rankBadge, { borderColor: color }]}>
      <ThemedText style={[styles.rankNumber, { color }]}>#{rank}</ThemedText>
      <ThemedText style={styles.rankLabel}>{t('challengeCompleted.rankLabel')}</ThemedText>
    </View>
  );
}

// ─── Screen ───────────────────────────────────────────────────────────────────

export default function ChallengeCompletedScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();

  const data = MOCK[id ?? '1'] ?? MOCK['1'];

  const completionPct = Math.round((data.daysCompleted / data.duration) * 100);

  async function handleShare() {
    await Share.share({
      message: t('challengeCompleted.shareMessage', {
        title: data.title,
        rank: data.rank,
        total: data.totalParticipants,
      }),
    });
  }

  return (
    <>
      <Stack.Screen options={{ title: t('challengeCompleted.screenTitle'), headerShown: false }} />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* ── Trophy header ── */}
        <View style={styles.header}>
          <Image source={TROPHY_IMAGE} style={styles.trophy} contentFit="contain" />
          <ThemedText style={styles.completedTitle}>{t('challengeCompleted.title')}</ThemedText>
          <ThemedText style={styles.completedSubtitle}>
            {t('challengeCompleted.subtitle', { title: data.title })}
          </ThemedText>
          <View style={styles.datePill}>
            <Ionicons name="calendar-outline" size={14} color={Palette.primaryShade3} />
            <ThemedText style={styles.dateText}>
              {t('challenges.completedOnLabel', { date: data.completedDate })}
            </ThemedText>
          </View>
        </View>

        {/* ── Rank + stats ── */}
        <View style={styles.statsCard}>
          <RankBadge rank={data.rank} />
          <View style={styles.statsDivider} />
          <View style={styles.statsList}>
            <View style={styles.statItem}>
              <ThemedText style={styles.statValue}>{completionPct}%</ThemedText>
              <ThemedText style={styles.statLabel}>{t('challenges.yourProgressLabel')}</ThemedText>
            </View>
            <View style={styles.statsVertDivider} />
            <View style={styles.statItem}>
              <ThemedText style={styles.statValue}>{data.daysCompleted}</ThemedText>
              <ThemedText style={styles.statLabel}>{t('challengeCompleted.daysCompletedLabel')}</ThemedText>
            </View>
            <View style={styles.statsVertDivider} />
            <View style={styles.statItem}>
              <ThemedText style={styles.statValue}>{data.totalParticipants}</ThemedText>
              <ThemedText style={styles.statLabel}>{t('challenges.participantsStat')}</ThemedText>
            </View>
          </View>
        </View>

        {/* ── Challenge info ── */}
        <View style={styles.codeRow}>
          <View style={styles.codeBadge}>
            <ThemedText style={styles.codeText}>{data.code}</ThemedText>
          </View>
          <ThemedText style={styles.challengeTitle} numberOfLines={2}>{data.title}</ThemedText>
        </View>

        {/* ── Actions ── */}
        <View style={styles.actions}>
          <ThemedButton
            label={t('challengeCompleted.viewLeaderboardBtn')}
            onPress={() => router.push({ pathname: '/(screens)/challenge-leaderboard', params: { id: data.id } })}
            icon={<Ionicons name="trophy-outline" size={16} color={Palette.background} />}
          />
          <ThemedButton
            label={t('challengeCompleted.shareBtn')}
            onPress={handleShare}
            variant="secondary"
            icon={<Ionicons name="share-outline" size={16} color={Palette.primaryShade3} />}
          />
          <ThemedButton
            label={t('challengeCompleted.backToDiscoverBtn')}
            onPress={() => router.replace('/(tabs)/challenge')}
            variant="ghost"
          />
        </View>

        <View style={styles.bottomSpacer} />
      </ScrollView>
    </>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  content: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.xl,
    gap: Spacing.lg,
  },

  // ── Header ──
  header: {
    alignItems: 'center',
    gap: Spacing.md,
    paddingTop: Spacing.lg,
  },
  trophy: {
    width: 140,
    height: 140,
  },
  completedTitle: {
    fontFamily: Fonts.bold,
    fontSize: FontSizes.xl,
    color: Palette.white,
    textAlign: 'center',
  },
  completedSubtitle: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.sm,
    color: Palette.base400,
    textAlign: 'center',
    lineHeight: 22,
  },
  datePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    backgroundColor: Palette.primaryShade1,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.full,
  },
  dateText: {
    fontFamily: Fonts.medium,
    fontSize: FontSizes.xs,
    color: Palette.primaryShade3,
  },

  // ── Stats card ──
  statsCard: {
    backgroundColor: Palette.primaryShade1,
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
    gap: Spacing.md,
    alignItems: 'center',
  },

  // ── Rank badge ──
  rankBadge: {
    alignItems: 'center',
    borderWidth: 2,
    borderRadius: BorderRadius.full,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
    gap: 2,
  },
  rankNumber: {
    fontFamily: Fonts.bold,
    fontSize: FontSizes.xxl,
  },
  rankLabel: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.xs,
    color: Palette.base400,
  },

  statsDivider: {
    width: '100%',
    height: 1,
    backgroundColor: Palette.base700,
  },
  statsList: {
    flexDirection: 'row',
    width: '100%',
  },
  statItem: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  statsVertDivider: {
    width: 1,
    backgroundColor: Palette.base700,
  },
  statValue: {
    fontFamily: Fonts.bold,
    fontSize: FontSizes.lg,
    color: Palette.white,
  },
  statLabel: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.xxs,
    color: Palette.base400,
  },

  // ── Code row ──
  codeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    backgroundColor: Palette.primaryShade1,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
  },
  codeBadge: {
    backgroundColor: Palette.secondaryTint,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.sm,
  },
  codeText: {
    fontFamily: Fonts.mono,
    fontSize: FontSizes.xs,
    color: Palette.primaryShade3,
  },
  challengeTitle: {
    flex: 1,
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.sm,
    color: Palette.white,
  },

  // ── Actions ──
  actions: {
    gap: Spacing.sm,
  },

  bottomSpacer: { height: Spacing.lg },
});
