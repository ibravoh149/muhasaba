import { Image, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Stack, useLocalSearchParams } from 'expo-router';

import { CATEGORY_IMAGES } from '@/components/goal-config/category-images';
import { PrayerPickerConfig } from '@/components/goal-config/prayer-picker';
import { TahajjudConfig } from '@/components/goal-config/tahajjud-config';
import { ThemedText } from '@/components/themed-text';
import { Fonts, FontSizes, Palette, Spacing } from '@/constants/theme';
import { useUserDeedConfigs } from '@/hooks/use-deed-configs';

function GenericConfigPlaceholder({ categoryKey }: Readonly<{ categoryKey: string }>) {
  const { t } = useTranslation();
  const heroImage = CATEGORY_IMAGES[categoryKey];
  return (
    <>
      <Stack.Screen options={{ title: t(`goals.${categoryKey}`) }} />
      <View style={styles.placeholder}>
        {!!heroImage && <Image source={heroImage} style={styles.heroImage} />}
        <ThemedText style={styles.placeholderText}>Configuration coming soon</ThemedText>
      </View>
    </>
  );
}

export default function GoalConfigScreen() {
  const { categoryId, categoryKey } = useLocalSearchParams<{
    categoryId: string;
    categoryKey: string;
    categoryName: string;
  }>();
  const { data: configs } = useUserDeedConfigs();

  if (!categoryKey || !categoryId || !configs) return null;

  const existingConfig = configs.find((c) => c.id === categoryId)?.config;

  switch (categoryKey) {
    case 'fard':
    case 'nawafil':
      return <PrayerPickerConfig configId={categoryId} categoryKey={categoryKey} existingConfig={existingConfig} />;
    case 'tahajjud':
    // case 'jumaat':
      return <TahajjudConfig configId={categoryId} categoryKey={categoryKey} existingConfig={existingConfig} />;
    default:
      return <GenericConfigPlaceholder categoryKey={categoryKey} />;
  }
}

const styles = StyleSheet.create({
  heroImage: {
    width: 120,
    height: 120,
  },
  placeholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.md,
    padding: Spacing.xl,
    backgroundColor: Palette.background,
  },
  placeholderText: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.md,
    color: Palette.base400,
    textAlign: 'center',
  },
});
