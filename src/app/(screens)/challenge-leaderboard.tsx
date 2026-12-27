import { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Stack, useLocalSearchParams } from 'expo-router';

import { Ionicons } from '@expo/vector-icons';

import { PersonAvatar } from '@/components/person-avatar';
import { ProgressBar } from '@/components/progress-bar';
import { ReportSheet } from '@/components/report-sheet';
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
import { useChallenge, useChallengeLeaderboard, useRemoveParticipant } from '@/hooks/use-challenges';
import { getApiError } from '@/lib/api-error';
import { currentDay, durationDays, personName } from '@/lib/challenge-display';
import type { GroupSummary, LeaderboardEntry } from '@/types/challenge';

function Fact({ label, onPress }: Readonly<{ label: string; onPress?: () => void }>) {
  return (
    <Pressable style={styles.fact} onPress={onPress} disabled={!onPress} hitSlop={6}>
      <ThemedText style={styles.factText}>{label}</ThemedText>
    </Pressable>
  );
}

function percent(entry: LeaderboardEntry) {
  return entry.days_scheduled ? Math.round((entry.days_hit / entry.days_scheduled) * 100) : 0;
}

function MyPlaceCard({ entry }: Readonly<{ entry: LeaderboardEntry }>) {
  const { t } = useTranslation();
  const pct = percent(entry);
  const ranked = entry.rank != null;
  return (
    <View style={styles.myCard}>
      <View>
        <ThemedText style={styles.myBig}>{ranked ? `#${entry.rank}` : `${pct}%`}</ThemedText>
        <ThemedText style={styles.muted}>
          {t(ranked ? 'challengeLeaderboard.yourPosition' : 'challengeLeaderboard.yourProgress')}
        </ThemedText>
      </View>
      <View style={styles.myRight}>
        <View style={styles.myLine}>
          <ThemedText style={styles.myDays}>
            {t('challengeLeaderboard.daysDone', { completed: entry.days_hit, total: entry.days_scheduled })}
          </ThemedText>
          {ranked ? <ThemedText style={styles.pct}>{pct}%</ThemedText> : null}
        </View>
        <ProgressBar progress={pct} height={6} fillColor={Palette.primaryShade3} />
      </View>
    </View>
  );
}

function LeaderboardRow({
  entry,
  isMe,
  onMore,
}: Readonly<{ entry: LeaderboardEntry; isMe: boolean; onMore?: () => void }>) {
  const { t } = useTranslation();
  const name = personName(entry.user);

  return (
    <View style={styles.row}>
      {entry.rank != null && (
        <ThemedText style={[styles.rank, entry.rank === 1 && styles.rankFirst]}>{entry.rank}</ThemedText>
      )}

      <PersonAvatar uri={entry.user?.avatar} name={name} size={40} />

      <View style={styles.rowContent}>
        <View style={styles.nameRow}>
          <ThemedText style={styles.name} numberOfLines={1}>{name}</ThemedText>
          {isMe ? <ThemedText style={styles.meText}>{t('challengeLeaderboard.meBadge')}</ThemedText> : null}
        </View>
        <ThemedText style={styles.muted}>
          {t('challengeLeaderboard.daysDone', { completed: entry.days_hit, total: entry.days_scheduled })}
        </ThemedText>
      </View>

      {entry.is_completed ? (
        <Ionicons name="checkmark-circle" size={22} color={Palette.primaryShade3} />
      ) : (
        <ThemedText style={styles.pct}>{percent(entry)}%</ThemedText>
      )}

      <View style={styles.moreSlot}>
        {onMore ? (
          <Pressable hitSlop={10} onPress={onMore} accessibilityRole="button" accessibilityLabel={t('challengeLeaderboard.moreFor', { name })}>
            <Ionicons name="ellipsis-vertical" size={16} color={Palette.base400} />
          </Pressable>
        ) : null}
      </View>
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
    {
      icon: 'calendar-outline',
      label: t('challengeLeaderboard.groupDaysHit'),
      value: summary.total_days_scheduled
        ? t('challengeLeaderboard.groupDaysOf', { hit: summary.total_days_hit, total: summary.total_days_scheduled })
        : String(summary.total_days_hit),
    },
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
  const { data: board, isPending, error, hasNextPage, isFetchingNextPage, fetchNextPage } = useChallengeLeaderboard(id);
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
  const hintKey = mode === 'group' ? 'challengeLeaderboard.groupHint' : 'challengeLeaderboard.unrankedHint';
  const people = board?.mode === 'group' ? board.summary.participant_count : board?.totalDocs;
  const me = board && board.mode !== 'group' ? (board.me ?? board.docs.find((e) => e.user_id === user?.id)) : undefined;

  return (
    <>
      <Stack.Screen options={{ title: t('challengeLeaderboard.title') }} />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {challenge ? (
          <View style={styles.header}>
            <ThemedText style={styles.title} numberOfLines={2}>{challenge.title}</ThemedText>
            {challenge.description ? (
              <ThemedText style={styles.desc} numberOfLines={2}>{challenge.description}</ThemedText>
            ) : null}
            <View style={styles.facts}>
              {challenge.code ? <Fact label={t('challengeLeaderboard.code', { code: challenge.code })} /> : null}
              {people ? <Fact label={t('challenges.participantsCount', { count: people })} /> : null}
              {challenge.started && !challenge.ended ? (
                <Fact
                  label={t('challenges.dayOfLabel', {
                    day: currentDay(challenge.start_date, challenge.end_date),
                    total: durationDays(challenge.start_date, challenge.end_date),
                  })}
                />
              ) : null}
            </View>
          </View>
        ) : null}

        {isPending ? <ActivityIndicator color={Palette.primary} /> : null}
        {error ? <ThemedText style={styles.errorText}>{t(getApiError(error))}</ThemedText> : null}

        {me ? <MyPlaceCard entry={me} /> : null}

        {board?.mode === 'group' ? (
          <>
            <ThemedText style={styles.muted}>{t(hintKey)}</ThemedText>
            <GroupSummaryCard summary={board.summary} />
          </>
        ) : null}

        {board && board.mode !== 'group' ? (
          <View>
            <ThemedText style={styles.sectionLabel}>{t('challengeLeaderboard.everyone')}</ThemedText>
            {mode === 'unranked' ? <ThemedText style={styles.muted}>{t(hintKey)}</ThemedText> : null}
            {board.docs.map((entry, index) => (
              <View key={entry.id}>
                {index > 0 ? <View style={styles.divider} /> : null}
                <LeaderboardRow
                  entry={entry}
                  isMe={entry.user_id === user?.id}
                  onMore={entry.user_id === user?.id ? undefined : () => openMore(entry)}
                />
              </View>
            ))}
            {hasNextPage ? (
              <ThemedButton
                label={t('challengeLeaderboard.loadMore')}
                variant="secondary"
                onPress={() => fetchNextPage()}
                loading={isFetchingNextPage}
                disabled={isFetchingNextPage}
              />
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
    paddingTop: Spacing.sm,
    gap: Spacing.lg,
  },

  header: { gap: Spacing.xs },
  title: {
    fontFamily: Fonts.bold,
    fontSize: FontSizes.xl,
    lineHeight: FontSizes.xl * 1.25,
    color: Palette.white,
  },
  desc: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.sm,
    lineHeight: 20,
    color: Palette.base400,
  },
  facts: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
    marginTop: Spacing.sm,
  },
  fact: {
    backgroundColor: Palette.primaryShade1,
    borderRadius: BorderRadius.full,
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: Spacing.xs,
  },
  factText: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.xs,
    color: Palette.base300,
  },
  myCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    backgroundColor: Palette.primaryShade1,
    borderRadius: BorderRadius.xl,
    padding: Spacing.md,
  },
  myBig: {
    fontFamily: Fonts.bold,
    fontSize: 32,
    lineHeight: 38,
    color: Palette.white,
  },
  myRight: { flex: 1, gap: Spacing.sm },
  myLine: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  myDays: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.sm,
    color: Palette.white,
  },
  muted: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.xs,
    color: Palette.base400,
  },
  sectionLabel: {
    fontFamily: Fonts.medium,
    fontSize: FontSizes.xs,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    color: Palette.base400,
    marginBottom: Spacing.xs,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: Palette.base700,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: Spacing.md,
  },
  rank: {
    width: 22,
    textAlign: 'center',
    fontFamily: Fonts.bold,
    fontSize: FontSizes.sm,
    color: Palette.base400,
  },
  rankFirst: { color: Palette.accent },
  rowContent: { flex: 1, gap: 2 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  name: {
    flexShrink: 1,
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.sm,
    color: Palette.white,
  },
  meText: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.xs,
    color: Palette.primaryShade3,
  },
  pct: {
    fontFamily: Fonts.bold,
    fontSize: FontSizes.sm,
    color: Palette.white,
  },
  moreSlot: { width: 16, alignItems: 'center' },

  bottomSpacer: { height: Spacing.lg },
});
