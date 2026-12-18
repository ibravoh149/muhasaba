import { Pressable, ScrollView, Share, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Stack, useLocalSearchParams, useRouter } from 'expo-router';

import { Ionicons } from '@expo/vector-icons';

import { ChallengeMiniHeader } from '@/components/challenge-mini-header';
import { ThemedText } from '@/components/themed-text';
import { BorderRadius, Fonts, FontSizes, Palette, Spacing } from '@/constants/theme';
import { useChallenge } from '@/hooks/use-challenges';
import { flipInRtl } from '@/lib/rtl';
import { challengeShareUrl } from '@/lib/share-link';



export default function ChallengeInviteScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();

  const { data: challenge } = useChallenge(id);

  async function handleShareLink() {
    if (!challenge) return;
    await Share.share({
      message: t('challengeInvite.shareMessage', {
        title: challenge.title,
        code: challenge.code,
        link: challengeShareUrl(challenge.code) ?? '',
      }),
    });
  }

  const OPTIONS = [
    {
      key: 'partners',
      icon: 'people-outline' as const,
      title: t('challengeInvite.partnersTitle'),
      desc: t('challengeInvite.partnersDesc'),
      onPress: () =>
        router.push({ pathname: '/(screens)/challenge-invite-partners', params: { id } }),
    },
    {
      key: 'search',
      icon: 'search-outline' as const,
      title: t('challengeInvite.searchTitle'),
      desc: t('challengeInvite.searchDesc'),
      onPress: () =>
        router.push({ pathname: '/(screens)/challenge-invite-search', params: { id } }),
    },
    {
      key: 'link',
      icon: 'link-outline' as const,
      title: t('challengeInvite.shareLinkTitle'),
      desc: t('challengeInvite.shareLinkDesc'),
      onPress: handleShareLink,
    },
  ];

  return (
    <>
      <Stack.Screen options={{ title: t('challengeInvite.title') }} />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + Spacing.xl }]}
        showsVerticalScrollIndicator={false}
      >
        <ChallengeMiniHeader id={id} />

        <ThemedText style={styles.sectionLabel}>{t('challengeInvite.chooseSectionLabel')}</ThemedText>

        {OPTIONS.map((opt) => (
          <Pressable key={opt.key} style={styles.optionCard} onPress={opt.onPress}>
            <View style={styles.optionIcon}>
              <Ionicons name={opt.icon} size={22} color={Palette.primaryShade3} />
            </View>
            <View style={styles.optionText}>
              <ThemedText style={styles.optionTitle}>{opt.title}</ThemedText>
              <ThemedText style={styles.optionDesc}>{opt.desc}</ThemedText>
            </View>
            <Ionicons name="chevron-forward" size={18} color={Palette.base500} style={flipInRtl} />
          </Pressable>
        ))}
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
    gap: Spacing.md,
  },

  // ── Mini challenge header ──
  challengeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    backgroundColor: Palette.primaryShade1,
    borderRadius: BorderRadius.xl,
    padding: Spacing.md,
  },
  challengeThumb: {
    width: 52,
    height: 52,
    borderRadius: BorderRadius.lg,
  },
  challengeInfo: { flex: 1, gap: 3 },
  challengeCode: {
    fontFamily: Fonts.medium,
    fontSize: FontSizes.xs,
    color: Palette.primaryShade3,
    letterSpacing: 0.5,
  },
  challengeTitle: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.sm,
    color: Palette.white,
    lineHeight: 20,
  },

  // ── Section label ──
  sectionLabel: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.md,
    color: Palette.white,
    marginTop: Spacing.sm,
  },

  // ── Option cards ──
  optionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    backgroundColor: Palette.primaryShade1,
    borderRadius: BorderRadius.xl,
    padding: Spacing.md,
  },
  optionIcon: {
    width: 44,
    height: 44,
    borderRadius: BorderRadius.full,
    backgroundColor: Palette.secondaryTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionText: { flex: 1, gap: 3 },
  optionTitle: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.sm,
    color: Palette.white,
  },
  optionDesc: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.xs,
    color: Palette.base400,
    lineHeight: 18,
  },
});
