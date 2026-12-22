import { type ComponentRef, useRef } from 'react';
import { ActivityIndicator, ScrollView, Share, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Image } from 'expo-image';
import { Redirect, Stack, useLocalSearchParams, useRouter } from 'expo-router';

import { Ionicons } from '@expo/vector-icons';

import { CodeBadge } from '@/components/challenge-card';
import { ChallengeCertificate } from '@/components/challenge-certificate';
import { ThemedButton } from '@/components/themed-button';
import { ThemedText } from '@/components/themed-text';
import {
  BorderRadius,
  Fonts,
  FontSizes,
  Palette,
  Spacing,
} from '@/constants/theme';
import { useAuth } from '@/context/auth';
import { useChallenge, useChallengeLeaderboard, useJoinedChallenges } from '@/hooks/use-challenges';
import { formatLongDate } from '@/lib/challenge-display';
import { isolated } from '@/lib/rtl';
import { shareViewAsImage } from '@/lib/share-view';

const TROPHY_IMAGE = require('@/assets/images/golden-cup.png');

// ─── Rank badge ───────────────────────────────────────────────────────────────

const RANK_COLORS: Record<number, string> = {
  1: '#F5CB10',
  2: '#99A1AF',
  3: '#DC8233',
};

function RankBadge({ rank }: Readonly<{ rank: number | null }>) {
  const { t } = useTranslation();
  if (rank == null) {
    return (
      <View style={styles.rankBadge}>
        <Ionicons name="checkmark" size={28} color={Palette.primaryShade3} />
        <ThemedText style={styles.rankLabel}>{t('challengeCompleted.completedBadge')}</ThemedText>
      </View>
    );
  }
  const color = RANK_COLORS[rank] ?? Palette.primaryShade3;
  return (
    <View style={styles.rankBadge}>
      <ThemedText style={[styles.rankNumber, { color }]}>#{rank}</ThemedText>
      <ThemedText style={styles.rankLabel}>{t('challengeCompleted.rankLabel')}</ThemedText>
    </View>
  );
}

// ─── Screen ───────────────────────────────────────────────────────────────────

export default function ChallengeCompletedScreen() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const { data: challenge } = useChallenge(id);
  const { data: board } = useChallengeLeaderboard(id);
  const { data: completed = [] } = useJoinedChallenges('completed');
  const certificateRef = useRef<ComponentRef<typeof View>>(null);

  if (!challenge) {
    return (
      <>
        <Stack.Screen options={{ title: t('challengeCompleted.screenTitle'), headerShown: false }} />
        <View style={styles.centered}>
          <ActivityIndicator color={Palette.primary} />
        </View>
      </>
    );
  }

  // Someone who left or was removed has nothing to celebrate here.
  if (!challenge.hasJoinedChallenge) {
    return <Redirect href={{ pathname: '/(screens)/challenge-detail', params: { id: challenge.id } }} />;
  }

  const progress = challenge.myProgress;
  const daysHit = progress?.days_hit ?? 0;
  const reached = !!progress?.is_completed && daysHit >= progress.days_required;
  const completionPct = progress?.days_scheduled ? Math.round((daysHit / progress.days_scheduled) * 100) : 0;
  const myEntry = board && board.mode !== 'group' ? board.docs.find((e) => e.user_id === user?.id) : undefined;
  const rank = board?.mode === 'ranked' ? (myEntry?.rank ?? null) : null;
  const participants = board?.mode === 'group' ? board.summary.participant_count : (board?.totalDocs ?? 0);
  const completedAt = completed.find((j) => j.challenge_id === challenge.id)?.completed_at;

  async function handleShare() {
    if (!challenge) return;
    // The certificate as a picture when there is one; the text otherwise.
    if (await shareViewAsImage(certificateRef, t('challengeCompleted.shareBtn'))) return;
    await Share.share({
      message:
        rank == null
          ? t('challengeCompleted.shareMessageNoRank', {
              title: isolated(challenge.title),
              hit: daysHit,
              scheduled: progress?.days_scheduled ?? 0,
            })
          : t('challengeCompleted.shareMessage', { title: isolated(challenge.title), rank, total: participants }),
    });
  }

  return (
    <>
      <Stack.Screen options={{ title: t('challengeCompleted.screenTitle'), headerShown: false }} />

      <ScrollView
        style={[styles.scroll, { marginTop: insets.top }]}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* ── Trophy header ── */}
        <View style={styles.header}>
          {reached ? (
            <Image source={TROPHY_IMAGE} style={styles.trophy} contentFit="contain" />
          ) : (
            <View style={styles.endedIcon}>
              <Ionicons name="flag-outline" size={36} color={Palette.primaryShade3} />
            </View>
          )}
          <ThemedText style={styles.completedTitle}>
            {t(reached ? 'challengeCompleted.title' : 'challengeCompleted.endedTitle')}
          </ThemedText>
          <ThemedText style={styles.completedSubtitle}>
            {reached
              ? t('challengeCompleted.subtitle', { title: isolated(challenge.title) })
              : t('challengeCompleted.endedSubtitle', {
                  title: isolated(challenge.title),
                  hit: daysHit,
                  scheduled: progress?.days_scheduled ?? 0,
                  required: progress?.days_required ?? 0,
                })}
          </ThemedText>
          {reached && completedAt ? (
            <View style={styles.datePill}>
              <Ionicons name="calendar-outline" size={14} color={Palette.primaryShade3} />
              <ThemedText style={styles.dateText}>
                {t('challenges.completedOnLabel', { date: formatLongDate(completedAt, i18n.language) })}
              </ThemedText>
            </View>
          ) : null}
        </View>

        {/* ── Rank + stats ── */}
        <View style={styles.statsCard}>
          {reached || rank != null ? (
            <>
              <RankBadge rank={rank} />
              <View style={styles.statsDivider} />
            </>
          ) : null}
          <View style={styles.statsList}>
            <View style={styles.statItem}>
              <ThemedText style={styles.statValue}>{completionPct}%</ThemedText>
              <ThemedText style={styles.statLabel}>{t('challengeLeaderboard.yourProgress')}</ThemedText>
            </View>
            <View style={styles.statsVertDivider} />
            <View style={styles.statItem}>
              <ThemedText style={styles.statValue}>{daysHit}</ThemedText>
              <ThemedText style={styles.statLabel}>{t('challengeCompleted.daysCompletedLabel')}</ThemedText>
            </View>
            <View style={styles.statsVertDivider} />
            <View style={styles.statItem}>
              <ThemedText style={styles.statValue}>{participants}</ThemedText>
              <ThemedText style={styles.statLabel}>{t('challenges.participantsStat')}</ThemedText>
            </View>
          </View>
        </View>

        {reached && progress ? (
          <View ref={certificateRef} collapsable={false}>
          <ChallengeCertificate
            name={[user?.firstName, user?.lastName].filter(Boolean).join(' ')}
            title={challenge.title}
            daysHit={daysHit}
            daysScheduled={progress.days_scheduled}
            date={completedAt ? formatLongDate(completedAt, i18n.language) : null}
          />
          </View>
        ) : null}

        {/* ── Challenge info ── */}
        <View style={styles.codeRow}>
          <CodeBadge code={challenge.code} />
          <ThemedText style={styles.challengeTitle} numberOfLines={2}>{challenge.title}</ThemedText>
        </View>

        {/* ── Actions ── */}
        <View style={styles.actions}>
          <ThemedButton
            label={t('challengeCompleted.viewLeaderboardBtn')}
            onPress={() => router.push({ pathname: '/(screens)/challenge-leaderboard', params: { id: challenge.id } })}
            icon={<Ionicons name="trophy-outline" size={16} color={Palette.white} />}
          />
          {reached ? (
            <ThemedButton
              label={t('challengeCompleted.shareBtn')}
              onPress={handleShare}
              variant="secondary"
              icon={<Ionicons name="share-outline" size={16} color={Palette.primaryShade3} />}
            />
          ) : null}
          <ThemedButton
            label={t('challengeCompleted.repeatBtn')}
            onPress={() => router.push({ pathname: '/(screens)/challenge-create', params: { repeatId: challenge.id } })}
            variant="secondary"
            icon={<Ionicons name="repeat-outline" size={16} color={Palette.primaryShade3} />}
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
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center' },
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
  endedIcon: {
    width: 88,
    height: 88,
    borderRadius: BorderRadius.full,
    backgroundColor: Palette.primaryShade1,
    alignItems: 'center',
    justifyContent: 'center',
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
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
    gap: 2,
  },
  rankNumber: {
    fontFamily: Fonts.bold,
    fontSize: FontSizes.xxl,
    lineHeight: FontSizes.xxl * 1.3,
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
    lineHeight: FontSizes.lg * 1.3,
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
