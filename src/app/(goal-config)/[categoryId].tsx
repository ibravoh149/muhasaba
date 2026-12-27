import { Image, Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Stack, useLocalSearchParams, useRouter } from 'expo-router';

import { Ionicons } from '@expo/vector-icons';

import { AdhkarConfig } from '@/components/goal-config/adhkar-config';
import { AlmsConfig } from '@/components/goal-config/alms-config';
import { CATEGORY_IMAGES } from '@/components/goal-config/category-images';
import { FastingConfig } from '@/components/goal-config/fasting-config';
import { JumaatConfig } from '@/components/goal-config/jumaat-config';
import { KindnessConfig } from '@/components/goal-config/kindness-config';
import { KinshipConfig } from '@/components/goal-config/kinship-config';
import { LearningConfig } from '@/components/goal-config/learning-config';
import { MemorizationConfig } from '@/components/goal-config/memorization-config';
import { PrayerPickerConfig } from '@/components/goal-config/prayer-picker';
import { QuranConfig } from '@/components/goal-config/quran-config';
import { TahajjudConfig } from '@/components/goal-config/tahajjud-config';
import { VisitingConfig } from '@/components/goal-config/visiting-config';
import { ThemedText } from '@/components/themed-text';
import { Fonts, FontSizes, Palette, Spacing } from '@/constants/theme';
import { useUserDeedConfigs } from '@/hooks/use-deed-configs';
import { flipInRtl } from '@/lib/rtl';

function ReturnToGoalButton() {
  const router = useRouter();
  const { returnToGoalId } = useLocalSearchParams<{ returnToGoalId?: string }>();
  return (
    <Pressable
      // The goal screen is normally right underneath; replacing would stack a second copy of it.
      onPress={() => (router.canGoBack() ? router.back() : router.replace(`/(screens)/goal/${returnToGoalId!}`))}
      hitSlop={8}
      style={{ marginRight: Spacing.sm }}
    >
      <Ionicons name="chevron-back" size={24} color={Palette.white} style={flipInRtl} />
    </Pressable>
  );
}

const renderReturnToGoalButton = () => <ReturnToGoalButton />;

function GenericConfigPlaceholder({ categoryKey }: Readonly<{ categoryKey: string }>) {
  const { t } = useTranslation();
  const heroImage = CATEGORY_IMAGES[categoryKey];
  return (
    <>
      <Stack.Screen options={{ title: t(`goals.${categoryKey}`) }} />
      <View style={styles.placeholder}>
        {!!heroImage && <Image source={heroImage} style={styles.heroImage} />}
        <ThemedText style={styles.placeholderText}>{t('goalConfig.comingSoon')}</ThemedText>
      </View>
    </>
  );
}

export default function GoalConfigScreen() {
  const { categoryId, categoryKey, returnToGoalId } = useLocalSearchParams<{
    categoryId: string;
    categoryKey: string;
    categoryName: string;
    returnToGoalId?: string;
  }>();
  const { data: configs } = useUserDeedConfigs();

  if (!categoryKey || !categoryId || !configs) return null;

  const goal = configs.find((c) => c.id === categoryId);
  const existingConfig = goal?.config;

  let content: React.ReactNode;
  switch (categoryKey) {
    case 'fard':
    case 'nawafil':
      content = <PrayerPickerConfig configId={categoryId} categoryKey={categoryKey} existingConfig={existingConfig} />;
      break;
    case 'jumaat':
      content = <JumaatConfig configId={categoryId} />;
      break;
    case 'tahajjud':
      content = <TahajjudConfig configId={categoryId} categoryKey={categoryKey} existingConfig={existingConfig} />;
      break;
    case 'quran':
      content = <QuranConfig configId={categoryId} categoryKey={categoryKey} existingConfig={existingConfig} />;
      break;
    case 'fasting':
      content = <FastingConfig configId={categoryId} existingConfig={existingConfig} />;
      break;
    case 'islamicLearning':
      content = <LearningConfig configId={categoryId} existingConfig={existingConfig} />;
      break;
    case 'adhkar':
      content = <AdhkarConfig configId={categoryId} existingConfig={existingConfig} />;
      break;
    case 'kinship':
      content = <KinshipConfig configId={categoryId} existingConfig={existingConfig} />;
      break;
    case 'almsGiving':
      content = <AlmsConfig configId={categoryId} existingConfig={existingConfig} isConfigured={!!goal?.isConfigured} />;
      break;
    case 'memorization':
      content = <MemorizationConfig configId={categoryId} existingConfig={existingConfig} />;
      break;
    case 'kindness':
      content = <KindnessConfig configId={categoryId} existingConfig={existingConfig} />;
      break;
    case 'visitation':
      content = <VisitingConfig configId={categoryId} existingConfig={existingConfig} />;
      break;
    default:
      content = <GenericConfigPlaceholder categoryKey={categoryKey} />;
  }

  return (
    <>
      <Stack.Screen
        options={returnToGoalId ? { headerLeft: renderReturnToGoalButton } : undefined}
      />
      {content}
    </>
  );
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
