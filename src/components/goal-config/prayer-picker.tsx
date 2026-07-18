import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { useRouter } from 'expo-router';

import { ThemedButton } from '@/components/themed-button';
import { ThemedText } from '@/components/themed-text';
import { BorderRadius, Fonts, FontSizes, Palette, Spacing } from '@/constants/theme';
import { useUpdateDeedCategory } from '@/hooks/use-deed-configs';

import { AnyPrayer, FARD_PRAYERS, NAWAFIL_PRAYERS } from './category-images';
import { GoalConfigShell } from './goal-config-shell';
import { SuccessModal } from './success-modal';

function PrayerChip({
  label,
  selected,
  onPress,
}: Readonly<{ label: string; selected: boolean; onPress: () => void }>) {
  return (
    <Pressable style={[styles.chip, selected && styles.chipSelected]} onPress={onPress}>
      <ThemedText style={[styles.chipLabel, selected && styles.chipLabelSelected]}>
        {label}
      </ThemedText>
      <View style={[styles.chipCircle, selected && styles.chipCircleSelected]}>
        {selected && <View style={styles.chipDot} />}
      </View>
    </Pressable>
  );
}

export function PrayerPickerConfig({
  configId,
  categoryKey,
  existingConfig,
}: Readonly<{ configId: string; categoryKey: 'fard' | 'nawafil'; existingConfig?: Record<string, unknown> }>) {
  const { t } = useTranslation();
  const router = useRouter();
  const updateMutation = useUpdateDeedCategory();

  const prayers: readonly AnyPrayer[] =
    categoryKey === 'nawafil' ? NAWAFIL_PRAYERS : FARD_PRAYERS;

  const [selectedPrayers, setSelectedPrayers] = useState<Set<AnyPrayer>>(() => {
    const saved = (existingConfig as { prayers?: string[] } | undefined)?.prayers;
    return new Set((saved ?? []) as AnyPrayer[]);
  });
  const [showSuccess, setShowSuccess] = useState(false);

  function togglePrayer(prayer: AnyPrayer) {
    setSelectedPrayers((prev) => {
      const next = new Set(prev);
      if (next.has(prayer)) next.delete(prayer);
      else next.add(prayer);
      return next;
    });
  }

  async function handleSubmit() {
    const prayers = Array.from(selectedPrayers);
    await updateMutation.mutateAsync(
      categoryKey === 'nawafil'
        ? { user_deed_config_id: configId, key: 'nawafil', nawafil: { prayers } }
        : { user_deed_config_id: configId, key: 'fard', fard: { prayers } },
    );
    setShowSuccess(true);
  }

  const sectionLabel =
    categoryKey === 'nawafil'
      ? t('goalConfig.selectNaflPrayers')
      : t('goalConfig.selectPrayers');

  return (
    <>
      <GoalConfigShell
        categoryKey={categoryKey}
        footer={
          <ThemedButton
            label={t('goalConfig.setTarget')}
            onPress={handleSubmit}
            disabled={selectedPrayers.size === 0 || updateMutation.isPending}
            loading={updateMutation.isPending}
          />
        }
      >
        <View style={styles.section}>
          <ThemedText style={styles.question}>{t('goalConfig.whichPrayerToTrack')}</ThemedText>
          <ThemedText style={styles.questionSubtitle}>
            {t('goalConfig.prayerTrackSubtitle')}
          </ThemedText>
        </View>

        <View style={styles.section}>
          <ThemedText style={styles.sectionLabel}>{sectionLabel}</ThemedText>
          <View style={styles.prayersGrid}>
            {prayers.map((prayer) => (
              <PrayerChip
                key={prayer}
                label={t(`goalConfig.${prayer}`)}
                selected={selectedPrayers.has(prayer)}
                onPress={() => togglePrayer(prayer)}
              />
            ))}
          </View>
          <ThemedText style={styles.selectedCount}>
            {t('goalConfig.selectedCount', { count: selectedPrayers.size, total: prayers.length })}
          </ThemedText>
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
  question: {
    fontFamily: Fonts.bold,
    fontSize: FontSizes.md,
    color: Palette.white,
  },
  questionSubtitle: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.sm,
    color: Palette.base400,
  },
  sectionLabel: {
    fontFamily: Fonts.medium,
    fontSize: FontSizes.sm,
    color: Palette.base300,
  },
  prayersGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    borderWidth: 1,
    borderColor: Palette.base700,
    borderRadius: BorderRadius.full,
    paddingVertical: 10,
    paddingHorizontal: Spacing.md,
  },
  chipSelected: {
    borderColor: Palette.base600,
    backgroundColor: Palette.primaryShade1,
  },
  chipLabel: {
    fontFamily: Fonts.medium,
    fontSize: FontSizes.sm,
    color: Palette.base400,
  },
  chipLabelSelected: {
    color: Palette.white,
  },
  chipCircle: {
    width: 18,
    height: 18,
    borderRadius: BorderRadius.full,
    borderWidth: 1.5,
    borderColor: Palette.base500,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipCircleSelected: {
    borderColor: Palette.accent,
    backgroundColor: Palette.accent,
  },
  chipDot: {
    width: 7,
    height: 7,
    borderRadius: BorderRadius.full,
    backgroundColor: Palette.background,
  },
  selectedCount: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.sm,
    color: Palette.base400,
    textAlign: 'center',
  },
});
