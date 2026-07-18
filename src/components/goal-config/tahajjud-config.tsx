import { useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { useRouter } from 'expo-router';

import { ThemedButton } from '@/components/themed-button';
import { ThemedText } from '@/components/themed-text';
import { BorderRadius, Fonts, FontSizes, Palette, Spacing } from '@/constants/theme';
import { useUpdateDeedCategory } from '@/hooks/use-deed-configs';

import { DURATION_OPTIONS } from './category-images';
import { GoalConfigShell } from './goal-config-shell';
import { SuccessModal } from './success-modal';

function DurationOption({
  label,
  selected,
  onPress,
}: Readonly<{ label: string; selected: boolean; onPress: () => void }>) {
  return (
    <Pressable style={styles.durationRow} onPress={onPress}>
      <ThemedText style={styles.durationLabel}>{label}</ThemedText>
      <View style={[styles.circle, selected && styles.circleSelected]}>
        {selected && <View style={styles.circleDot} />}
      </View>
    </Pressable>
  );
}

export function TahajjudConfig({
  configId,
  categoryKey,
  existingConfig,
}: Readonly<{ configId: string; categoryKey: 'tahajjud' | 'jumaat'; existingConfig?: Record<string, unknown> }>) {
  const { t } = useTranslation();
  const router = useRouter();
  const updateMutation = useUpdateDeedCategory();
  const scrollRef = useRef<ScrollView>(null);

  const savedTarget = (existingConfig as { target?: number } | undefined)?.target;
  const savedKey = savedTarget == null ? null : String(savedTarget);
  const isPreset = DURATION_OPTIONS.some((o) => o.key === savedKey);

  const [selectedDuration, setSelectedDuration] = useState<string | null>(isPreset ? savedKey : null);
  const [customDuration, setCustomDuration] = useState<string>(isPreset || savedTarget == null ? '' : (savedKey ?? ''));
  const [showSuccess, setShowSuccess] = useState(false);

  const canSubmit = selectedDuration !== null || customDuration.trim().length > 0;

  async function handleSubmit() {
    const target = Number.parseInt(selectedDuration ?? customDuration, 10);
    await updateMutation.mutateAsync(
      categoryKey === 'jumaat'
        ? { user_deed_config_id: configId, key: 'jumaat', jumaat: { target } }
        : { user_deed_config_id: configId, key: 'tahajjud', tahajjud: { target } },
    );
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
              disabled={!canSubmit || updateMutation.isPending}
              loading={updateMutation.isPending}
            />
          </>
        }
      >
        <View style={styles.section}>
          <ThemedText style={styles.sectionLabel}>{t('goalConfig.howMuchTime')}</ThemedText>
          <ThemedText style={styles.subtitle}>{t('goalConfig.timeSubtitle')}</ThemedText>
          <View style={styles.durationList}>
            {DURATION_OPTIONS.map(({ key, labelKey }) => (
              <DurationOption
                key={key}
                label={t(labelKey)}
                selected={selectedDuration === key}
                onPress={() => {
                  setSelectedDuration(key);
                  setCustomDuration('');
                }}
              />
            ))}
          </View>
          <TextInput
            style={[styles.customInput, customDuration.length > 0 && styles.customInputActive]}
            placeholder={t('goalConfig.min15')}
            placeholderTextColor={Palette.base500}
            keyboardType="number-pad"
            value={customDuration}
            onFocus={() => setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 350)}
            onChangeText={(text) => {
              setCustomDuration(text);
              if (text.length > 0) setSelectedDuration(null);
            }}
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
  durationList: {
    gap: 2,
  },
  durationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: Palette.base700,
    borderRadius: BorderRadius.md,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.md,
  },
  durationLabel: {
    fontFamily: Fonts.medium,
    fontSize: FontSizes.md,
    color: Palette.white,
  },
  circle: {
    width: 18,
    height: 18,
    borderRadius: BorderRadius.full,
    borderWidth: 1.5,
    borderColor: Palette.base500,
    alignItems: 'center',
    justifyContent: 'center',
  },
  circleSelected: {
    borderColor: Palette.accent,
    backgroundColor: Palette.accent,
  },
  circleDot: {
    width: 7,
    height: 7,
    borderRadius: BorderRadius.full,
    backgroundColor: Palette.background,
  },
  customInput: {
    borderWidth: 1,
    borderColor: Palette.base700,
    borderRadius: BorderRadius.md,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.md,
    fontFamily: Fonts.medium,
    fontSize: FontSizes.md,
    color: Palette.white,
  },
  customInputActive: {
    borderColor: Palette.accent,
  },
  errorText: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.sm,
    color: '#E05252',
    textAlign: 'center',
  },
});
