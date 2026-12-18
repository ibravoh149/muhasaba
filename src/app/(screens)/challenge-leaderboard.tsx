import { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Image } from 'expo-image';
import { Stack, useLocalSearchParams } from 'expo-router';

import { Ionicons } from '@expo/vector-icons';

import { CodeBadge } from '@/components/challenge-card';
import { PersonAvatar } from '@/components/person-avatar';
import { ProgressBar } from '@/components/progress-bar';
import { ReportSheet } from '@/components/report-sheet';
import { ThemedText } from '@/components/themed-text';
import {
  BorderRadius,
  Fonts,
  FontSizes,
  Palette,
  Spacing,
} from '@/constants/theme';
import { useAuth } from '@/context/auth';
import { useChallenge, useChallengeLeaderboard, useRemoveParticipant } from '@/hooks/use-challenges';
import { getApiError } from '@/lib/api-error';
import { challengeImage, personName } from '@/lib/challenge-display';
import type { GroupSummary, LeaderboardEntry } from '@/types/challenge';

// ─── Medal ────────────────────────────────────────────────────────────────────

const MEDAL_COLORS = {
  1: '#F5CB10',
  2: '#99A1AF',
  3: '#DC8233',
} as const;

function MedalIcon({ rank }: Readonly<{ rank: number }>) {
  const color = MEDAL_COLORS[rank as keyof typeof MEDAL_COLORS];
  if (!color) {
    return (
      <View style={styles.rankNumberWrap}>
        <ThemedText style={styles.rankNumber}>{rank}</ThemedText>
      </View>
    );
  }
  return (
    <View style={styles.medalWrap}>
      <View style={[styles.medalRibbon, { backgroundColor: '#335DDC' }]} />
      <View style={[styles.medal, { backgroundColor: color }]}>
        <ThemedText style={styles.medalText}>{rank}</ThemedText>
      </View>
    </View>
  );
}


// ─── Row ──────────────────────────────────────────────────────────────────────

function LeaderboardRow({
  entry,
  isMe,
  onMore,
}: Readonly<{ entry: LeaderboardEntry; isMe: boolean; onMore?: () => void }>) {
  const { t } = useTranslation();
  const name = personName(entry.user);
  const pct = entry.days_scheduled ? Math.round((entry.days_hit / entry.days_scheduled) * 100) : 0;

  return (
    <View style={[styles.row, isMe && styles.rowMe]}>
      {entry.rank != null && (
        <View style={styles.rankCol}>
          <MedalIcon rank={entry.rank} />
        </View>
      )}

      <PersonAvatar uri={entry.user?.avatar} name={name} size={44} />

      <View style={styles.rowContent}>
        <View style={styles.nameRow}>
          <ThemedText style={styles.name} numberOfLines={1}>{name}</ThemedText>
          {isMe && (
            <View style={styles.meBadge}>
              <ThemedText style={styles.meBadgeText}>{t('challengeLeaderboard.meBadge')}</ThemedText>
            </View>
          )}
        </View>
        <ThemedText style={styles.dayOf}>
          {t('challenges.daysCompletedLabel', { completed: entry.days_hit, total: entry.days_scheduled })}
        </ThemedText>
        <ProgressBar progress={pct} height={4} fillColor={Palette.primaryShade3} />
      </View>

      <View style={styles.scoreCol}>
        {entry.is_completed ? (
          <Ionicons name="checkmark-circle" size={22} color={Palette.primaryShade3} />
        ) : (
          <ThemedText style={styles.scorePct}>{pct}%</ThemedText>
        )}
      </View>

      {onMore ? (
        <Pressable hitSlop={10} onPress={onMore} accessibilityRole="button" accessibilityLabel={t('challengeLeaderboard.moreFor', { name })}>
          <Ionicons name="ellipsis-vertical" size={18} color={Palette.base400} />
        </Pressable>
      ) : null}
    </View>
  );
}

function GroupSummaryCard({ summary }: Readonly<{ summary: GroupSummary }>) {
  const { t } = useTranslation();
  const stats = [
    { icon: 'people-outline', label: t('challengeLeaderboard.groupParticipants'), value: String(summary.participant_count) },
    {
      icon: 'trending-up-outline',
      label: t('challengeLeaderboard.groupAverage'),
      value: `${Math.round(summary.average_completion_rate * 100)}%`,
    },
    { icon: 'calendar-outline', label: t('challengeLeaderboard.groupDaysHit'), value: String(summary.total_days_hit) },
    { icon: 'trophy-outline', label: t('challengeLeaderboard.groupCompleted'), value: String(summary.completed_count) },
  ];
  return (
    <View style={styles.groupGrid}>
      {stats.map((s) => (
        <View key={s.label} style={styles.groupCell}>
          <Ionicons name={s.icon as never} size={20} color={Palette.primaryShade3} />
          <ThemedText style={styles.groupValue}>{s.value}</ThemedText>
          <ThemedText style={styles.groupLabel}>{s.label}</ThemedText>
        </View>
      ))}
    </View>
  );
}

// ─── Screen ───────────────────────────────────────────────────────────────────

export default function ChallengeLeaderboardScreen() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const { data: challenge } = useChallenge(id);
  const { data: board, isPending, error } = useChallengeLeaderboard(id);
  const removeParticipant = useRemoveParticipant();
  const [reporting, setReporting] = useState<LeaderboardEntry | null>(null);

  // The server only sends request_counts to the challenge's creator.
  const canRemove = challenge?.request_counts !== undefined && !challenge.ended;

  function confirmRemove(entry: LeaderboardEntry) {
    const name = personName(entry.user);
    Alert.alert(t('challengeLeaderboard.removeConfirmTitle', { name }), t('challengeLeaderboard.removeConfirmBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('challengeLeaderboard.removeConfirmBtn'),
        style: 'destructive',
        onPress: () =>
          removeParticipant.mutate(
            { id, userId: entry.user_id },
            { onError: (e) => Alert.alert(t('common.error'), t(getApiError(e) as never)) },
          ),
      },
    ]);
  }

  function openMore(entry: LeaderboardEntry) {
    Alert.alert(personName(entry.user), undefined, [
      { text: t('challengeLeaderboard.reportParticipant'), onPress: () => setReporting(entry) },
      ...(canRemove
        ? [
            {
              text: t('challengeLeaderboard.removeParticipant'),
              style: 'destructive' as const,
              onPress: () => confirmRemove(entry),
            },
          ]
        : []),
      { text: t('common.cancel'), style: 'cancel' as const },
    ]);
  }

  const mode = board?.mode ?? challenge?.leaderboard_mode ?? 'unranked';
  const hintKey =
    mode === 'ranked'
      ? 'challengeLeaderboard.updatesHint'
      : mode === 'group'
        ? 'challengeLeaderboard.groupHint'
        : 'challengeLeaderboard.unrankedHint';

  return (
    <>
      <Stack.Screen options={{ title: t('challengeLeaderboard.title') }} />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* ── Challenge header ── */}
        {challenge ? (
          <View style={styles.challengeHeader}>
            <Image source={challengeImage(challenge.deed_category_id?.key)} style={styles.challengeImage} contentFit="cover" />
            <View style={styles.challengeInfo}>
              {challenge.code ? <CodeBadge code={challenge.code} /> : null}
              <ThemedText style={styles.challengeTitle} numberOfLines={2}>
                {challenge.title}
              </ThemedText>
              <ThemedText style={styles.challengeDesc} numberOfLines={2}>
                {challenge.description}
              </ThemedText>
            </View>
          </View>
        ) : null}

        {/* ── Leaderboard section ── */}
        <ThemedText style={styles.sectionTitle}>{t('challengeLeaderboard.title')}</ThemedText>
        <ThemedText style={styles.sectionHint}>{t(hintKey)}</ThemedText>

        {isPending ? <ActivityIndicator color={Palette.primary} /> : null}
        {error ? <ThemedText style={styles.errorText}>{t(getApiError(error))}</ThemedText> : null}

        {board?.mode === 'group' ? <GroupSummaryCard summary={board.summary} /> : null}

        {board && board.mode !== 'group' ? (
          <View style={styles.list}>
            {board.docs.map((entry) => (
              <LeaderboardRow
                key={entry.id}
                entry={entry}
                isMe={entry.user_id === user?.id}
                onMore={entry.user_id === user?.id ? undefined : () => openMore(entry)}
              />
            ))}
            {board.me && !board.docs.some((entry) => entry.user_id === board.me?.user_id) ? (
              <>
                <ThemedText style={styles.sectionHint}>{t('challengeLeaderboard.yourPosition')}</ThemedText>
                <LeaderboardRow entry={board.me} isMe />
              </>
            ) : null}
          </View>
        ) : null}

        <View style={styles.bottomSpacer} />
      </ScrollView>

      <ReportSheet
        visible={reporting !== null}
        challengeId={id}
        userId={reporting?.user_id}
        personName={reporting ? personName(reporting.user) : undefined}
        onClose={() => setReporting(null)}
      />
    </>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  scoreCol: {
    minWidth: 44,
    alignItems: 'flex-end',
  },
  scorePct: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.sm,
    color: Palette.white,
  },
  errorText: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.sm,
    color: Palette.danger,
    textAlign: 'center',
  },
  groupGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  groupCell: {
    flexBasis: '48%',
    flexGrow: 1,
    backgroundColor: Palette.primaryShade1,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    gap: Spacing.xs,
    alignItems: 'center',
  },
  groupValue: {
    fontFamily: Fonts.bold,
    fontSize: FontSizes.xl,
    lineHeight: FontSizes.xl * 1.3,
    color: Palette.white,
  },
  groupLabel: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.xs,
    color: Palette.base400,
    textAlign: 'center',
  },
  scroll: { flex: 1 },
  content: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    gap: Spacing.sm,
  },

  // ── Challenge header ──
  challengeHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.md,
    marginBottom: Spacing.md,
  },
  challengeImage: {
    width: 64,
    height: 64,
    borderRadius: BorderRadius.full,
  },
  challengeInfo: {
    flex: 1,
    gap: Spacing.xs,
  },
  challengeTitle: {
    fontFamily: Fonts.bold,
    fontSize: FontSizes.lg,
    color: Palette.white,
  },
  challengeDesc: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.sm,
    color: Palette.base400,
    lineHeight: 20,
  },

  // ── Section header ──
  sectionTitle: {
    fontFamily: Fonts.bold,
    fontSize: FontSizes.md,
    color: Palette.white,
    marginTop: Spacing.xs,
  },
  sectionHint: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.xs,
    color: Palette.base400,
    marginBottom: Spacing.xs,
  },

  // ── List ──
  list: {
    gap: Spacing.sm,
  },

  // ── Row ──
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Palette.primaryShade1,
    borderRadius: BorderRadius.lg,
    paddingVertical: Spacing.sm + 2,
    paddingHorizontal: Spacing.md,
    gap: Spacing.sm,
  },
  rowMe: {
    borderWidth: 1,
    borderColor: Palette.primaryShade3,
  },

  // ── Rank col ──
  rankCol: {
    width: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Medal (top 3)
  medalWrap: {
    alignItems: 'center',
    gap: 0,
  },
  medalRibbon: {
    width: 8,
    height: 10,
    borderRadius: 2,
    marginBottom: -4,
    zIndex: 1,
  },
  medal: {
    width: 28,
    height: 28,
    borderRadius: BorderRadius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  medalText: {
    fontFamily: Fonts.bold,
    fontSize: FontSizes.xs,
    color: Palette.black,
  },

  // Plain rank number (4+)
  rankNumberWrap: {
    width: 28,
    alignItems: 'center',
  },
  rankNumber: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.sm,
    color: Palette.base400,
  },

  // ── Avatar ──
  avatar: {
    width: 44,
    height: 44,
    borderRadius: BorderRadius.full,
  },

  // ── Row content ──
  rowContent: {
    flex: 1,
    gap: 2,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  name: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.sm,
    color: Palette.white,
  },
  meBadge: {
    backgroundColor: Palette.base700,
    borderRadius: BorderRadius.full,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
  },
  meBadgeText: {
    fontFamily: Fonts.medium,
    fontSize: FontSizes.xxs,
    color: Palette.base300,
  },
  dayOf: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.xs,
    color: Palette.warm,
  },

  // ── Streak col ──
  streakCol: {
    alignItems: 'center',
    gap: 0,
  },
  streakFire: {
    fontSize: 16,
  },
  streakCount: {
    fontFamily: Fonts.bold,
    fontSize: FontSizes.md,
    color: Palette.white,
    lineHeight: 22,
  },
  streakLabel: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.xxs,
    color: Palette.base400,
  },

  bottomSpacer: { height: Spacing.lg },
});
