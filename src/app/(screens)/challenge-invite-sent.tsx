import { ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Image } from 'expo-image';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';

import { Ionicons } from '@expo/vector-icons';

import { ThemedButton } from '@/components/themed-button';
import { ThemedText } from '@/components/themed-text';
import { BorderRadius, Fonts, FontSizes, Palette, Spacing } from '@/constants/theme';
import { useChallenge } from '@/hooks/use-challenges';
import { challengeImage } from '@/lib/challenge-display';



export default function ChallengeInviteSentScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { id, invited, skipped } = useLocalSearchParams<{ id: string; invited: string; skipped: string }>();
  const { data: challenge } = useChallenge(id);
  const insets = useSafeAreaInsets();

  const inviteCount = Number.parseInt(invited ?? '0', 10);
  const skippedCount = Number.parseInt(skipped ?? '0', 10);

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + Spacing.xl, paddingBottom: insets.bottom + 100 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Envelope icon hero */}
        <View style={styles.heroWrap}>
          <View style={styles.envelopeOuter}>
            <View style={styles.envelopeInner}>
              <Ionicons name="mail" size={44} color={Palette.primaryShade3} />
            </View>
          </View>
          {/* Small check badge */}
          <View style={styles.checkBadge}>
            <Ionicons name="checkmark" size={13} color={Palette.background} />
          </View>
        </View>

        <ThemedText style={styles.title}>{t('challengeInvite.sentTitle')}</ThemedText>
        <ThemedText style={styles.subtitle}>
          {t('challengeInvite.sentSubtitle', { count: inviteCount })}
        </ThemedText>

        {/* Info row */}
        <View style={styles.infoRow}>
          <View style={styles.infoIcon}>
            <Ionicons name="people-outline" size={16} color={Palette.primaryShade3} />
          </View>
          <ThemedText style={styles.infoText}>
            {t('challengeInvite.sentInfoRow', { count: inviteCount })}
          </ThemedText>
        </View>
        {skippedCount > 0 ? (
          <ThemedText style={styles.skippedText}>{t('challengeInvite.skippedInfo', { count: skippedCount })}</ThemedText>
        ) : null}

        {/* Challenge card */}
        <View style={styles.challengeCard}>
          <Image source={challengeImage(challenge?.deed_category_id?.key)} style={styles.challengeThumb} contentFit="cover" />
          <View style={styles.challengeInfo}>
            <ThemedText style={styles.challengeTitle} numberOfLines={2}>{challenge?.title ?? ''}</ThemedText>
            {challenge?.isPrivate ? (
              <View style={styles.privateBadge}>
                <Ionicons name="lock-closed" size={10} color={Palette.base400} />
                <ThemedText style={styles.privateBadgeText}>{t('challengeCreate.privateOption')}</ThemedText>
              </View>
            ) : null}
          </View>
        </View>
      </ScrollView>

      <View style={[styles.ctaContainer, { paddingBottom: insets.bottom + Spacing.md }]}>
        <ThemedButton
          label={t('challengeInvite.backBtn')}
          onPress={() => router.replace('/(tabs)/challenge')}
        />
      </View>
    </>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  skippedText: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.xs,
    color: Palette.base400,
    textAlign: 'center',
  },
  scroll: { flex: 1, backgroundColor: Palette.background },
  content: {
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    gap: Spacing.lg,
  },

  // ── Hero ──
  heroWrap: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
    width: 100,
    height: 100,
  },
  envelopeOuter: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: Palette.primaryShade1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  envelopeInner: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: Palette.secondaryTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkBadge: {
    position: 'absolute',
    top: 0,
    right: 0,
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: Palette.primaryShade3,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: Palette.background,
  },

  // ── Text ──
  title: {
    fontFamily: Fonts.bold,
    fontSize: FontSizes.xl,
    color: Palette.white,
    textAlign: 'center',
  },
  subtitle: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.sm,
    color: Palette.base400,
    textAlign: 'center',
    lineHeight: 22,
  },

  // ── Info row ──
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Palette.primaryShade1,
    borderRadius: BorderRadius.lg,
    paddingVertical: Spacing.sm + 2,
    paddingHorizontal: Spacing.md,
    width: '100%',
  },
  infoIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: Palette.secondaryTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoText: {
    flex: 1,
    fontFamily: Fonts.medium,
    fontSize: FontSizes.sm,
    color: Palette.base300,
  },

  // ── Challenge card ──
  challengeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    backgroundColor: Palette.primaryShade1,
    borderRadius: BorderRadius.xl,
    padding: Spacing.md,
    width: '100%',
  },
  challengeThumb: {
    width: 60,
    height: 60,
    borderRadius: BorderRadius.lg,
  },
  challengeInfo: { flex: 1, gap: Spacing.xs },
  challengeTitle: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.sm,
    color: Palette.white,
    lineHeight: 20,
  },
  privateBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    alignSelf: 'flex-start',
  },
  privateBadgeText: {
    fontFamily: Fonts.medium,
    fontSize: FontSizes.xs,
    color: Palette.base400,
  },

  // ── CTA ──
  ctaContainer: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    backgroundColor: Palette.background,
    borderTopWidth: 1,
    borderTopColor: Palette.primaryShade1,
  },
});
