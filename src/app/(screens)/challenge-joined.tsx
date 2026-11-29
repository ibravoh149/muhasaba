import { ScrollView, Share, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Image } from 'expo-image';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';

import { Ionicons } from '@expo/vector-icons';

import {
  type ChallengeData,
  CodeBadge,
  StatusPill,
} from '@/components/challenge-card';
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

const PLACEHOLDER_IMAGE = require('@/assets/images/goals/salat.png');

const MOCK_CHALLENGES: Record<string, ChallengeData> = {
  '1': {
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
    daysLeft: 25,
    goal: 'To pray Fajr on time everyday.',
    creator: {
      name: 'Sadia Haruna',
      completionRate: 82,
      challengesCreated: 12,
    },
    joinStatus: 'joined',
  },
};

// ─── Screen ───────────────────────────────────────────────────────────────────

export default function ChallengeJoinedScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();

  const challenge = MOCK_CHALLENGES[id ?? '1'] ?? MOCK_CHALLENGES['1'];

  async function handleShare() {
    await Share.share({
      message: t('challengeJoined.shareMessage', { title: challenge.title, code: challenge.code }),
    });
  }

  return (
    <>
      <Stack.Screen options={{ title: t('challengeJoined.screenTitle'), headerShown: false }} />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* ── Celebration header ── */}
        <View style={styles.celebrationHeader}>
          <View style={styles.checkCircle}>
            <Ionicons name="checkmark" size={40} color={Palette.background} />
          </View>
          <ThemedText style={styles.joinedTitle}>{t('challengeJoined.title')}</ThemedText>
          <ThemedText style={styles.joinedSubtitle}>{t('challengeJoined.subtitle')}</ThemedText>
        </View>

        {/* ── Challenge preview card ── */}
        <View style={styles.challengeCard}>
          <Image source={challenge.image} style={styles.cardImage} contentFit="cover" />
          <View style={styles.cardInfo}>
            {challenge.code && <CodeBadge code={challenge.code} />}
            <ThemedText style={styles.cardTitle} numberOfLines={2}>{challenge.title}</ThemedText>
            <ThemedText style={styles.cardDesc} numberOfLines={2}>{challenge.description}</ThemedText>
            <View style={styles.cardStatus}>
              <StatusPill phase={challenge.phase} />
              <ThemedText style={styles.cardStatusLabel}>
                {challenge.startsLabel}
              </ThemedText>
            </View>
          </View>
        </View>

        {/* ── Creator row ── */}
        <View style={styles.creatorRow}>
          <View style={styles.creatorAvatar}>
            <Ionicons name="person-outline" size={18} color={Palette.base400} />
          </View>
          <View>
            <ThemedText style={styles.createdByLabel}>{t('challenges.createdByLabel')}</ThemedText>
            <ThemedText style={styles.creatorName}>{challenge.creator.name}</ThemedText>
          </View>
          <View style={styles.creatorStats}>
            <View style={styles.creatorStat}>
              <Ionicons name="star" size={12} color={Palette.accent} />
              <ThemedText style={styles.creatorStatText}>
                {t('challenges.completionRateLabel', { rate: challenge.creator.completionRate })}
              </ThemedText>
            </View>
            <View style={styles.creatorStat}>
              <Ionicons name="trophy" size={12} color={Palette.accent} />
              <ThemedText style={styles.creatorStatText}>
                {t('challenges.challengesCreatedLabel', { count: challenge.creator.challengesCreated })}
              </ThemedText>
            </View>
          </View>
        </View>

        {/* ── Actions ── */}
        <View style={styles.actions}>
          <ThemedButton
            label={t('challengeJoined.goToMyChallengesBtn')}
            onPress={() => router.replace('/(tabs)/challenge')}
          />
          <ThemedButton
            label={t('challengeJoined.shareBtn')}
            onPress={handleShare}
            variant="secondary"
            icon={<Ionicons name="share-outline" size={16} color={Palette.primaryShade3} />}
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
    paddingTop: Spacing.xxl,
    gap: Spacing.lg,
  },

  // ── Celebration ──
  celebrationHeader: {
    alignItems: 'center',
    gap: Spacing.md,
    paddingTop: Spacing.lg,
  },
  checkCircle: {
    width: 80,
    height: 80,
    borderRadius: BorderRadius.full,
    backgroundColor: Palette.primaryShade3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  joinedTitle: {
    fontFamily: Fonts.bold,
    fontSize: FontSizes.xl,
    color: Palette.white,
    textAlign: 'center',
  },
  joinedSubtitle: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.sm,
    color: Palette.base400,
    textAlign: 'center',
    lineHeight: 22,
  },

  // ── Challenge card ──
  challengeCard: {
    backgroundColor: Palette.primaryShade1,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    flexDirection: 'row',
    gap: Spacing.md,
    alignItems: 'flex-start',
  },
  cardImage: {
    width: 64,
    height: 64,
    borderRadius: BorderRadius.md,
  },
  cardInfo: {
    flex: 1,
    gap: Spacing.xs,
  },
  cardTitle: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.md,
    color: Palette.white,
  },
  cardDesc: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.xs,
    color: Palette.base400,
    lineHeight: 18,
  },
  cardStatus: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  cardStatusLabel: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.xs,
    color: Palette.base400,
  },

  // ── Creator ──
  creatorRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
  },
  creatorAvatar: {
    width: 40,
    height: 40,
    borderRadius: BorderRadius.full,
    backgroundColor: Palette.secondaryTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  createdByLabel: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.xxs,
    color: Palette.base400,
  },
  creatorName: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.sm,
    color: Palette.white,
  },
  creatorStats: {
    marginLeft: 'auto',
    gap: Spacing.xs,
    alignItems: 'flex-end',
  },
  creatorStat: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  creatorStatText: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.xxs,
    color: Palette.base400,
  },

  // ── Actions ──
  actions: {
    gap: Spacing.sm,
  },

  bottomSpacer: { height: Spacing.lg },
});
