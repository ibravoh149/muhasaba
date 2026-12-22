import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { useRouter } from 'expo-router';

import { PrayerCheckList } from '@/components/questionnaire/prayer-check-list';
import { ThemedButton } from '@/components/themed-button';
import { ThemedText } from '@/components/themed-text';
import { Fonts, FontSizes, Palette, Spacing } from '@/constants/theme';
import { useUpdateDeedCategory } from '@/hooks/use-deed-configs';
import { alertChangeNotSaved } from '@/lib/log-error';

import { type AnyPrayer, FARD_PRAYERS, NAWAFIL_PRAYERS } from './category-images';
import { GoalConfigShell } from './goal-config-shell';
import { SuccessModal } from './success-modal';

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
    return new Set((saved ?? []).map((p) => (p === 'dhuhr' ? 'duhr' : p)) as AnyPrayer[]);
  });
  const [showSuccess, setShowSuccess] = useState(false);

  function togglePrayer(key: string) {
    const prayer = key as AnyPrayer;
    setSelectedPrayers((prev) => {
      const next = new Set(prev);
      if (next.has(prayer)) next.delete(prayer);
      else next.add(prayer);
      return next;
    });
  }

  async function handleSubmit() {
    const prayersList = Array.from(selectedPrayers);
    try {
      await updateMutation.mutateAsync(
        categoryKey === 'nawafil'
          ? { user_deed_config_id: configId, key: 'nawafil', nawafil: { prayers: prayersList } }
          : { user_deed_config_id: configId, key: 'fard', fard: { prayers: prayersList } },
      );
      setShowSuccess(true);
    } catch (error) {
      alertChangeNotSaved(error);
    }
  }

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
          <PrayerCheckList
            prayers={prayers}
            selected={selectedPrayers}
            onToggle={togglePrayer}
          />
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
  selectedCount: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.sm,
    color: Palette.base400,
    textAlign: 'center',
  },
});
