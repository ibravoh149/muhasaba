import { useRef, useState } from 'react';
import { type ScrollViewInstance, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { useRouter } from 'expo-router';

import { AmountPicker } from '@/components/amount-picker';
import { ThemedButton } from '@/components/themed-button';
import { ThemedText } from '@/components/themed-text';
import { Fonts, FontSizes, Palette, Spacing } from '@/constants/theme';
import { useUpdateDeedCategory } from '@/hooks/use-deed-configs';

import { GoalConfigShell } from './goal-config-shell';
import { SuccessModal } from './success-modal';

const PRESETS = [15, 30, 45, 60] as const;

export function TahajjudConfig({
  configId,
  categoryKey,
  existingConfig,
}: Readonly<{ configId: string; categoryKey: 'tahajjud'; existingConfig?: Record<string, unknown> }>) {
  const { t } = useTranslation();
  const router = useRouter();
  const updateMutation = useUpdateDeedCategory();
  const scrollRef = useRef<ScrollViewInstance>(null);

  const savedTarget = (existingConfig as { target?: number } | undefined)?.target;
  const [target, setTarget] = useState<number | null>(savedTarget && savedTarget > 0 ? Math.round(savedTarget) : null);
  const [showSuccess, setShowSuccess] = useState(false);

  async function handleSubmit() {
    if (target === null) return;
    await updateMutation.mutateAsync({
      user_deed_config_id: configId,
      key: 'tahajjud',
      tahajjud: { target },
    });
    setShowSuccess(true);
  }

  return (
    <>
      <GoalConfigShell
        categoryKey={categoryKey}
        scrollRef={scrollRef}
        footer={
          <>
            {updateMutation.isError && (
              <ThemedText style={styles.errorText}>{t('common.error')}</ThemedText>
            )}
            <ThemedButton
              label={updateMutation.isPending ? '' : t('goalConfig.setTarget')}
              onPress={handleSubmit}
              disabled={target === null || updateMutation.isPending}
              loading={updateMutation.isPending}
            />
          </>
        }
      >
        <View style={styles.section}>
          <ThemedText style={styles.sectionLabel}>{t('goalConfig.howMuchTime')}</ThemedText>
          <ThemedText style={styles.subtitle}>{t('goalConfig.timeSubtitle')}</ThemedText>
          <AmountPicker
            presets={PRESETS}
            value={target}
            onChange={setTarget}
            formatLabel={(count) => t('goalConfig.quran.mins', { count })}
            otherPlaceholder={t('goalConfig.otherMinutes')}
            onOtherFocus={() => setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 350)}
          />
        </View>
      </GoalConfigShell>

      <SuccessModal
        visible={showSuccess}
        title={t('goalConfig.targetSet', { name: t(`goals.${categoryKey}`) })}
        onDone={() => {
          setShowSuccess(false);
          router.back();
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  section: {
    paddingHorizontal: Spacing.lg,
    gap: Spacing.sm,
  },
  sectionLabel: {
    fontFamily: Fonts.medium,
    fontSize: FontSizes.sm,
    color: Palette.base300,
  },
  subtitle: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.sm,
    color: Palette.base400,
  },
  errorText: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.sm,
    color: '#E05252',
    textAlign: 'center',
  },
});
