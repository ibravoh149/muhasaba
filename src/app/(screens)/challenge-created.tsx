import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Image } from 'expo-image';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';

import { CATEGORY_IMAGES } from '@/components/goal-config/category-images';
import { ThemedButton } from '@/components/themed-button';
import { ThemedText } from '@/components/themed-text';
import { BorderRadius, Fonts, FontSizes, Palette, Spacing } from '@/constants/theme';

// Static confetti — positions set once so the layout is stable
const CONFETTI: {
  top: number;
  left?: number;
  right?: number;
  size: number;
  color: string;
  rotate: string;
}[] = [
  { top: 18, left: 24, size: 16, color: '#F5CB10', rotate: '25deg' },
  { top: 50, right: 28, size: 12, color: '#DC8233', rotate: '-18deg' },
  { top: 40, left: 90, size: 20, color: Palette.primaryShade2, rotate: '42deg' },
  { top: 85, right: 55, size: 10, color: '#EF4444', rotate: '-32deg' },
  { top: 110, left: 8, size: 14, color: Palette.primaryShade3, rotate: '12deg' },
  { top: 140, right: 12, size: 18, color: '#F5CB10', rotate: '58deg' },
  { top: 170, left: 55, size: 8, color: '#DC8233', rotate: '-22deg' },
  { top: 195, right: 76, size: 13, color: Palette.primaryShade2, rotate: '37deg' },
  { top: 22, right: 48, size: 10, color: Palette.primaryShade3, rotate: '-48deg' },
  { top: 75, left: 115, size: 16, color: '#EF4444', rotate: '17deg' },
  { top: 155, left: 30, size: 11, color: '#F5CB10', rotate: '-60deg' },
  { top: 30, right: 90, size: 9, color: Palette.primaryShade3, rotate: '70deg' },
];


export default function ChallengeCreatedScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { title, categoryKey } = useLocalSearchParams<{ title?: string; categoryKey?: string }>();
  const image = categoryKey ? CATEGORY_IMAGES[categoryKey] : undefined;

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.content, { paddingTop: insets.top + Spacing.xl, paddingBottom: insets.bottom + 100 }]}
        showsVerticalScrollIndicator={false}
      >
        {/* Hero: confetti squares around dark circle */}
        <View style={styles.heroWrap}>
          {CONFETTI.map((c, i) => (
            <View
              key={`c-${i}`}
              style={[
                styles.confettiSquare,
                {
                  top: c.top,
                  width: c.size,
                  height: c.size,
                  backgroundColor: c.color,
                  transform: [{ rotate: c.rotate }],
                  ...(c.left !== undefined ? { left: c.left } : {}),
                  ...(c.right !== undefined ? { right: c.right } : {}),
                },
              ]}
            />
          ))}

          <View style={styles.checkCircle}>
            <View style={styles.checkInner}>
              <ThemedText style={styles.checkMark}>✓</ThemedText>
            </View>
          </View>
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
        <ThemedButton
          label={t('challengeCreated.viewChallengesBtn')}
          onPress={() => router.replace('/(tabs)/challenge')}
        />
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

  // ── Confetti / hero ──
  heroWrap: {
    width: 260,
    height: 240,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  confettiSquare: {
    position: 'absolute',
    borderRadius: 3,
  },
  checkCircle: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: Palette.primaryShade1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkInner: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: Palette.secondaryTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkMark: {
    fontFamily: Fonts.bold,
    fontSize: 32,
    color: Palette.primaryShade3,
    lineHeight: 40,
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
    borderRadius: BorderRadius.xl,
    padding: Spacing.md,
    width: '100%',
  },
  challengeThumb: {
    width: 64,
    height: 64,
    borderRadius: BorderRadius.lg,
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
