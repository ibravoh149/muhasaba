import { ScrollView, Share, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Image } from 'expo-image';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';

import { Ionicons } from '@expo/vector-icons';

import { CodeBadge, StatusPill } from '@/components/challenge-card';
import { ThemedButton } from '@/components/themed-button';
import { ThemedText } from '@/components/themed-text';
import {
  BorderRadius,
  Fonts,
  FontSizes,
  Palette,
  Spacing,
} from '@/constants/theme';
import { useChallenge } from '@/hooks/use-challenges';
import { challengeImage, formatShortDate, hasStarted, personName } from '@/lib/challenge-display';
import { challengeShareUrl } from '@/lib/share-link';

// ─── Screen ───────────────────────────────────────────────────────────────────

export default function ChallengeJoinedScreen() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: challenge } = useChallenge(id);

  if (!challenge) {
    return <Stack.Screen options={{ title: t('challengeJoined.screenTitle'), headerShown: false }} />;
  }

  const started = hasStarted(challenge.start_date);
  const startDate = formatShortDate(challenge.start_date, i18n.language);

  async function handleShare() {
    if (!challenge) return;
    await Share.share({
      message: t('challengeJoined.shareMessage', {
        title: challenge.title,
        code: challenge.code,
        link: challengeShareUrl(challenge.code) ?? '',
      }),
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
          <ThemedText style={styles.joinedSubtitle}>{t(challenge.leaderboard_mode === 'ranked' ? 'challengeJoined.subtitle' : 'challengeJoined.subtitleNoRanking')}</ThemedText>
        </View>

        {/* ── Challenge preview card ── */}
        <View style={styles.challengeCard}>
          <Image source={challengeImage(challenge.deed_category_id?.key)} style={styles.cardImage} contentFit="cover" />
          <View style={styles.cardInfo}>
            {challenge.code && <CodeBadge code={challenge.code} />}
            <ThemedText style={styles.cardTitle} numberOfLines={2}>{challenge.title}</ThemedText>
            <ThemedText style={styles.cardDesc} numberOfLines={2}>{challenge.description}</ThemedText>
            <View style={styles.cardStatus}>
              <StatusPill phase={started ? 'ongoing' : 'upcoming'} />
              <ThemedText style={styles.cardStatusLabel}>
                {t(started ? 'challengeDetail.startedLabel' : 'challengeDetail.startsInLabel', { label: startDate })}
              </ThemedText>
            </View>
          </View>
        </View>

        {/* ── Creator row ── */}
        <View style={styles.creatorRow}>
          <View style={styles.creatorAvatar}>
            {challenge.created_by.avatar ? (
              <Image source={{ uri: challenge.created_by.avatar }} style={styles.creatorAvatarImage} />
            ) : (
              <Ionicons name="person-outline" size={18} color={Palette.base400} />
            )}
          </View>
          <View>
            <ThemedText style={styles.createdByLabel}>{t('challenges.createdByLabel')}</ThemedText>
            <ThemedText style={styles.creatorName}>{personName(challenge.created_by)}</ThemedText>
          </View>
          <View style={styles.creatorStats}>
            <View style={styles.creatorStat}>
              <Ionicons name="star" size={12} color={Palette.accent} />
              <ThemedText style={styles.creatorStatText}>
                {t('challenges.completionRateLabel', { rate: Math.round((challenge.creatorCompletionRate ?? 0) * 100) })}
              </ThemedText>
            </View>
            <View style={styles.creatorStat}>
              <Ionicons name="trophy" size={12} color={Palette.accent} />
              <ThemedText style={styles.creatorStatText}>
                {t('challenges.challengesCreatedLabel', { count: challenge.creatorChallengesCreated })}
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
  creatorAvatarImage: {
    width: '100%',
    height: '100%',
  },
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
    overflow: 'hidden',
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
