import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { useRouter } from 'expo-router';

import { Ionicons } from '@expo/vector-icons';

import { ThemedButton } from '@/components/themed-button';
import { ThemedText } from '@/components/themed-text';
import { Fonts, FontSizes, Palette, Spacing } from '@/constants/theme';

// Shown when a challenge no longer exists: a dead share link, or one deleted while
// someone had it open.
export function ChallengeNotFound({
  icon = 'trash-outline',
  title,
  body,
}: Readonly<{ icon?: keyof typeof Ionicons.glyphMap; title: string; body: string }>) {
  const { t } = useTranslation();
  const router = useRouter();
  return (
    <View style={styles.root}>
      <Ionicons name={icon} size={44} color={Palette.base400} />
      <ThemedText style={styles.title}>{title}</ThemedText>
      <ThemedText style={styles.body}>{body}</ThemedText>
      <ThemedButton label={t('joinLink.goToChallengesBtn')} onPress={() => router.replace('/(tabs)/challenge')} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Palette.background,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.xl,
  },
  title: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.lg,
    color: Palette.white,
    textAlign: 'center',
  },
  body: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.sm,
    color: Palette.base400,
    textAlign: 'center',
    marginBottom: Spacing.sm,
  },
});
