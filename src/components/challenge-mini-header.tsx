import { StyleSheet, View } from 'react-native';

import { Image } from 'expo-image';

import { ThemedText } from '@/components/themed-text';
import { BorderRadius, Fonts, FontSizes, Palette, Spacing } from '@/constants/theme';
import { useChallenge } from '@/hooks/use-challenges';
import { challengeImage } from '@/lib/challenge-display';

// Compact "which challenge is this about" card used across the invite flow.
export function ChallengeMiniHeader({ id }: Readonly<{ id: string | undefined }>) {
  const { data: challenge } = useChallenge(id);

  return (
    <View style={styles.challengeHeader}>
      <Image
        source={challengeImage(challenge?.deed_category_id?.key)}
        style={styles.challengeThumb}
        contentFit="cover"
      />
      <View style={styles.challengeInfo}>
        <ThemedText style={styles.challengeCode}>{challenge?.code ?? ''}</ThemedText>
        <ThemedText style={styles.challengeTitle} numberOfLines={2}>
          {challenge?.title ?? ''}
        </ThemedText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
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
});
