import { Image, Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Confetti } from '@/components/confetti';
import { Appear } from '@/components/motion';
import { ThemedButton } from '@/components/themed-button';
import { ThemedText } from '@/components/themed-text';
import { Fonts, FontSizes, LineHeights, Palette, Spacing } from '@/constants/theme';

function ConfirmationBase({
  title,
  description,
  onUpdateAnother,
  onGoHome,
  showConfetti = false,
}: Readonly<{
  title: string;
  description: string;
  onUpdateAnother: () => void;
  onGoHome: () => void;
  showConfetti?: boolean;
}>) {
  const { t } = useTranslation();
  return (
    <View style={styles.screen}>
      {showConfetti && <Confetti />}
      <Appear style={styles.body}>
        {!showConfetti && (
          <Image source={require('@/assets/images/cut-moon.png')} style={styles.moon} resizeMode="contain" />
        )}
        <ThemedText style={styles.title}>{title}</ThemedText>
        <ThemedText style={styles.description}>{description}</ThemedText>
      </Appear>
      <Appear index={3} style={styles.footer}>
        <ThemedButton
          label={t('questionnaire.updateAnotherGoal')}
          onPress={onUpdateAnother}
          fullWidth
        />
        <Pressable onPress={onGoHome} hitSlop={8}>
          <ThemedText style={styles.goHome}>{t('questionnaire.goToHome')}</ThemedText>
        </Pressable>
      </Appear>
    </View>
  );
}

export function ExemptConfirmation({
  title,
  description,
  onUpdateAnother,
  onGoHome,
}: Readonly<{ title?: string; description?: string; onUpdateAnother: () => void; onGoHome: () => void }>) {
  const { t } = useTranslation();
  return (
    <ConfirmationBase
      title={title ?? t('questionnaire.exemptTitle')}
      description={description ?? t('questionnaire.exemptDesc')}
      onUpdateAnother={onUpdateAnother}
      onGoHome={onGoHome}
    />
  );
}

export function SuccessConfirmation({
  onUpdateAnother,
  onGoHome,
  about = 'prayer',
}: Readonly<{ onUpdateAnother: () => void; onGoHome: () => void; about?: 'prayer' | 'general' }>) {
  const { t } = useTranslation();
  return (
    <ConfirmationBase
      title={t('questionnaire.wellDoneTitle')}
      description={t(about === 'prayer' ? 'questionnaire.wellDoneDesc' : 'questionnaire.wellDoneDescGeneral')}
      onUpdateAnother={onUpdateAnother}
      onGoHome={onGoHome}
      showConfetti
    />
  );
}

export function ReflectionConfirmation({
  onUpdateAnother,
  onGoHome,
}: Readonly<{ onUpdateAnother: () => void; onGoHome: () => void }>) {
  const { t } = useTranslation();
  return (
    <ConfirmationBase
      title={t('questionnaire.reflectionTitle')}
      description={t('questionnaire.reflectionDesc')}
      onUpdateAnother={onUpdateAnother}
      onGoHome={onGoHome}
    />
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Palette.background,
    justifyContent: 'space-between',
    paddingBottom: Spacing.xl,
  },
  body: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.xl,
    gap: Spacing.md,
  },
  moon: {
    width: 120,
    height: 120,
    marginBottom: Spacing.sm,
  },
  title: {
    fontFamily: Fonts.bold,
    fontSize: FontSizes.xl,
    color: Palette.white,
    textAlign: 'center',
    lineHeight: LineHeights.xl * 1.2,
  },
  description: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.sm,
    color: Palette.base400,
    textAlign: 'center',
    lineHeight: LineHeights.sm * 1.5,
  },
  footer: {
    paddingHorizontal: Spacing.lg,
    gap: Spacing.md,
    alignItems: 'center',
  },
  goHome: {
    fontFamily: Fonts.medium,
    fontSize: FontSizes.sm,
    color: Palette.white,
  },
});
