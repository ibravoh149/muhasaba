import { useRef, useState } from 'react';
import { type ScrollViewInstance, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { useRouter } from 'expo-router';

import { AmountPicker } from '@/components/amount-picker';
import { type DayKey, DAYS, FrequencyPicker } from '@/components/frequency-picker';
import { SelectOption } from '@/components/select-option';
import { ThemedButton } from '@/components/themed-button';
import { ThemedText } from '@/components/themed-text';
import { Fonts, FontSizes, Palette, Spacing } from '@/constants/theme';
import { useUpdateDeedCategory } from '@/hooks/use-deed-configs';
import { DeedFrequency } from '@/types/deed';

import { GoalConfigShell } from './goal-config-shell';
import { SuccessModal } from './success-modal';

export type LearningUnit = 'minutes' | 'pages';

const TARGET_PRESETS: Record<LearningUnit, readonly number[]> = {
  minutes: [10, 15, 30, 60],
  pages: [5, 10, 20, 30],
};

export function LearningConfig({
  configId,
  existingConfig,
}: Readonly<{ configId: string; existingConfig?: Record<string, unknown> }>) {
  const { t } = useTranslation();
  const router = useRouter();
  const updateMutation = useUpdateDeedCategory();
  const scrollRef = useRef<ScrollViewInstance>(null);

  const savedTarget = typeof existingConfig?.target === 'number' ? existingConfig.target : null;
  const savedDays = Array.isArray(existingConfig?.target_days)
    ? (existingConfig.target_days as string[]).filter((d): d is DayKey => (DAYS as readonly string[]).includes(d))
    : [];

  const [unit, setUnit] = useState<LearningUnit>(existingConfig?.unit === 'pages' ? 'pages' : 'minutes');
  const [target, setTarget] = useState<number | null>(savedTarget);
  const [frequency, setFrequency] = useState<DeedFrequency>(
    existingConfig?.frequency === DeedFrequency.Weekly ? DeedFrequency.Weekly : DeedFrequency.Daily,
  );
  const [targetDays, setTargetDays] = useState<DayKey[]>(savedDays);
  const [showSuccess, setShowSuccess] = useState(false);

  const hasDays = frequency === DeedFrequency.Daily || targetDays.length > 0;
  const canSubmit = target !== null && hasDays;

  function chooseUnit(next: LearningUnit) {
    if (next === unit) return;
    setUnit(next);
    setTarget(null);
  }

  async function handleSubmit() {
    if (target === null) return;
    const base = { target, target_format: 'fixed' as const, unit, frequency };
    await updateMutation.mutateAsync({
      user_deed_config_id: configId,
      key: 'islamicLearning',
      islamicLearning: frequency === DeedFrequency.Weekly ? { ...base, target_days: targetDays } : base,
    });
    setShowSuccess(true);
  }

  return (
    <>
      <GoalConfigShell
        categoryKey="islamicLearning"
        scrollRef={scrollRef}
        footer={
          <>
            {updateMutation.isError && <ThemedText style={styles.errorText}>{t('common.error')}</ThemedText>}
            <ThemedButton
              label={updateMutation.isPending ? '' : t('goalConfig.setTarget')}
              onPress={handleSubmit}
              disabled={!canSubmit || updateMutation.isPending}
              loading={updateMutation.isPending}
            />
          </>
        }
      >
        <View style={styles.section}>
          <ThemedText style={styles.sectionLabel}>{t('goalConfig.learningSetup.countQuestion')}</ThemedText>
          <ThemedText style={styles.subtitle}>{t('goalConfig.learningSetup.countSubtitle')}</ThemedText>
          <View style={styles.list}>
            <SelectOption
              label={t('goalConfig.learningSetup.byMinutes')}
              selected={unit === 'minutes'}
              onPress={() => chooseUnit('minutes')}
            />
            <SelectOption
              label={t('goalConfig.learningSetup.byPages')}
              selected={unit === 'pages'}
              onPress={() => chooseUnit('pages')}
            />
          </View>
        </View>

        <View style={styles.section}>
          <ThemedText style={styles.sectionLabel}>{t('goalConfig.learningSetup.target')}</ThemedText>
          <AmountPicker
            presets={TARGET_PRESETS[unit]}
            value={target}
            onChange={setTarget}
            formatLabel={(count) => t(unit === 'minutes' ? 'goalConfig.quran.mins' : 'goalConfig.quran.pages', { count })}
            otherPlaceholder={t('goalConfig.learningSetup.other')}
            onOtherFocus={() => setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 350)}
          />
        </View>

        <View style={styles.section}>
          <FrequencyPicker
            frequency={frequency}
            targetDays={targetDays}
            onFrequencyChange={setFrequency}
            onDaysChange={setTargetDays}
          />
        </View>
      </GoalConfigShell>

      <SuccessModal
        visible={showSuccess}
        title={t('goalConfig.targetSet', { name: t('goals.islamicLearning') })}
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
  list: {
    gap: 2,
  },
  errorText: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.sm,
    color: '#E05252',
    textAlign: 'center',
  },
});
