import { ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Image } from 'expo-image';
import { Stack, useLocalSearchParams } from 'expo-router';

import { Ionicons } from '@expo/vector-icons';

import { type ChallengeData,CodeBadge } from '@/components/challenge-card';
import { ThemedText } from '@/components/themed-text';
import {
  BorderRadius,
  Fonts,
  FontSizes,
  Palette,
  Spacing,
} from '@/constants/theme';

// ─── Types ────────────────────────────────────────────────────────────────────

type LeaderboardEntry = {
  rank: number;
  name: string;
  avatar?: string;
  currentDay: number;
  totalDays: number;
  streak: number;
  isMe?: boolean;
};

// ─── Mock data ────────────────────────────────────────────────────────────────

const PLACEHOLDER_IMAGE = require('@/assets/images/goals/salat.png');

const MOCK_CHALLENGE: ChallengeData = {
  id: '1',
  code: 'SALAT-356',
  image: PLACEHOLDER_IMAGE,
  title: 'Pray Salat on time',
  description: '30 days fajr consistency. Pray Fajr on time everyday and build consistency with others.',
  isPrivate: false,
  phase: 'ongoing',
  participants: 50,
  startsLabel: '5 days ago',
  duration: '30 days',
  daysLeft: 1,
  goal: 'To pray Fajr on time everyday.',
  creator: { name: 'Sadia Haruna', completionRate: 82, challengesCreated: 12 },
  joinStatus: 'joined',
};

const MOCK_ENTRIES: LeaderboardEntry[] = [
  { rank: 1, name: 'Ibrahim',  currentDay: 29, totalDays: 30, streak: 28, isMe: true },
  { rank: 2, name: 'Uthman',   currentDay: 28, totalDays: 30, streak: 26 },
  { rank: 3, name: 'Mutmaina', currentDay: 27, totalDays: 30, streak: 25 },
  { rank: 4, name: 'Ruhullah', currentDay: 25, totalDays: 30, streak: 20 },
  { rank: 5, name: 'Habeeb',   currentDay: 23, totalDays: 30, streak: 16 },
  { rank: 6, name: 'Mahmuda',  currentDay: 19, totalDays: 30, streak: 15 },
  { rank: 7, name: 'Rizqa',    currentDay: 15, totalDays: 30, streak: 13 },
  { rank: 8, name: 'Esa',      currentDay: 13, totalDays: 30, streak: 11 },
  { rank: 9, name: 'Laith',    currentDay: 9,  totalDays: 30, streak: 10 },
  { rank: 10, name: 'Daud',    currentDay: 8,  totalDays: 30, streak: 3  },
];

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

function LeaderboardRow({ entry }: Readonly<{ entry: LeaderboardEntry }>) {
  const { t } = useTranslation();

  return (
    <View style={[styles.row, entry.isMe && styles.rowMe]}>
      {/* Rank */}
      <View style={styles.rankCol}>
        <MedalIcon rank={entry.rank} />
      </View>

      {/* Avatar */}
      <Image source={PLACEHOLDER_IMAGE} style={styles.avatar} contentFit="cover" />

      {/* Name + progress */}
      <View style={styles.rowContent}>
        <View style={styles.nameRow}>
          <ThemedText style={styles.name}>{entry.name}</ThemedText>
          {entry.isMe && (
            <View style={styles.meBadge}>
              <ThemedText style={styles.meBadgeText}>{t('challengeLeaderboard.meBadge')}</ThemedText>
            </View>
          )}
        </View>
        <ThemedText style={styles.dayOf}>
          {t('challenges.dayOfLabel', { day: entry.currentDay, total: entry.totalDays })}
        </ThemedText>
      </View>

      {/* Streak */}
      <View style={styles.streakCol}>
        <ThemedText style={styles.streakFire}>🔥</ThemedText>
        <ThemedText style={styles.streakCount}>{entry.streak}</ThemedText>
        <ThemedText style={styles.streakLabel}>{t('challengeLeaderboard.streakLabel')}</ThemedText>
      </View>
    </View>
  );
}

// ─── Screen ───────────────────────────────────────────────────────────────────

export default function ChallengeLeaderboardScreen() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();

  const challenge = MOCK_CHALLENGE;

  return (
    <>
      <Stack.Screen
        options={{
          title: t('challengeLeaderboard.title'),
          headerRight: () => (
            <Ionicons name="ellipsis-vertical" size={18} color={Palette.base400} />
          ),
        }}
      />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* ── Challenge header ── */}
        <View style={styles.challengeHeader}>
          <Image source={challenge.image} style={styles.challengeImage} contentFit="cover" />
          <View style={styles.challengeInfo}>
            {challenge.code && <CodeBadge code={challenge.code} />}
            <ThemedText style={styles.challengeTitle} numberOfLines={2}>
              {challenge.title}
            </ThemedText>
            <ThemedText style={styles.challengeDesc} numberOfLines={2}>
              {challenge.description}
            </ThemedText>
          </View>
        </View>

        {/* ── Leaderboard section ── */}
        <ThemedText style={styles.sectionTitle}>{t('challengeLeaderboard.title')}</ThemedText>
        <ThemedText style={styles.sectionHint}>{t('challengeLeaderboard.updatesHint')}</ThemedText>

        <View style={styles.list}>
          {MOCK_ENTRIES.map((entry) => (
            <LeaderboardRow key={entry.rank} entry={entry} />
          ))}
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
