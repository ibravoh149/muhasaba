import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Image } from 'expo-image';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';

import { Ionicons } from '@expo/vector-icons';

import { CATEGORY_IMAGES } from '@/components/goal-config/category-images';
import { ThemedButton } from '@/components/themed-button';
import { ThemedText } from '@/components/themed-text';
import { BorderRadius, Fonts, FontSizes, Palette, Spacing } from '@/constants/theme';

export default function ChallengeCreatedScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { id, title, categoryKey } = useLocalSearchParams<{ id?: string; title?: string; categoryKey?: string }>();
  const image = categoryKey ? CATEGORY_IMAGES[categoryKey] : undefined;

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.content, { paddingTop: insets.top + Spacing.xl, paddingBottom: insets.bottom + 100 }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.check}>
          <Ionicons name="checkmark" size={36} color={Palette.primaryShade3} />
        </View>

        <ThemedText style={styles.title}>{t('challengeCreated.title')}</ThemedText>
        <ThemedText style={styles.subtitle}>{t('challengeCreated.subtitle')}</ThemedText>

        {/* Challenge card */}
        <View style={styles.challengeCard}>
          {image ? <Image source={image} style={styles.challengeThumb} contentFit="cover" /> : null}
          <ThemedText style={styles.challengeTitle} numberOfLines={2}>
            {title}
          </ThemedText>
        </View>
      </ScrollView>

      <View style={[styles.ctaContainer, { paddingBottom: insets.bottom + Spacing.md }]}>
        {id ? (
          <ThemedButton
            label={t('challengeCreated.inviteBtn')}
            onPress={() => router.push({ pathname: '/(screens)/challenge-invite', params: { id } })}
          />
        ) : null}
        <Pressable
          hitSlop={8}
          onPress={() => router.replace('/(tabs)/challenge')}
          style={styles.backLink}
        >
          <ThemedText style={styles.backLinkText}>{t('challengeCreated.backBtn')}</ThemedText>
        </Pressable>
      </View>
    </>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: Palette.background },
  content: {
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    gap: Spacing.lg,
  },

  check: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: Palette.secondaryTint,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: Spacing.xxl,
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
  },

  // ── Challenge card ──
  challengeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    backgroundColor: Palette.primaryShade1,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    width: '100%',
  },
  challengeThumb: {
    width: 48,
    height: 48,
    borderRadius: 24,
  },
  challengeTitle: {
    flex: 1,
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.md,
    color: Palette.white,
    lineHeight: 22,
  },

  // ── CTA ──
  ctaContainer: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    gap: Spacing.sm,
    backgroundColor: Palette.background,
    borderTopWidth: 1,
    borderTopColor: Palette.primaryShade1,
  },
  backLink: {
    alignItems: 'center',
    paddingBottom: Spacing.xs,
  },
  backLinkText: {
    fontFamily: Fonts.medium,
    fontSize: FontSizes.sm,
    color: Palette.base400,
  },
});
