import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { useRouter } from 'expo-router';

import { Ionicons } from '@expo/vector-icons';
import { useQueryClient } from '@tanstack/react-query';

import { KnownSurahsSheet, Stepper } from '@/components/memorization/surah-sheets';
import { ThemedButton } from '@/components/themed-button';
import { ThemedText } from '@/components/themed-text';
import { BorderRadius, Fonts, FontSizes, Palette, Spacing } from '@/constants/theme';
import { useUpdateDeedCategory } from '@/hooks/use-deed-configs';
import { MEMORIZATION_KEY } from '@/hooks/use-memorization';
import { alertChangeNotSaved } from '@/lib/log-error';
import { asSurahs, ayahsIn } from '@/lib/surahs';

import { GoalConfigShell } from './goal-config-shell';
import { savedSchedule, type Schedule, scheduleOk, schedulePayload, SchedulePicker } from './schedule-picker';
import { SuccessModal } from './success-modal';

export const MEMORIZATION_TARGET_MAX = 100;
const FIRST_TARGET = 3;

export function MemorizationConfig({
  configId,
  existingConfig,
}: Readonly<{ configId: string; existingConfig?: Record<string, unknown> }>) {
  const { t } = useTranslation();
  const router = useRouter();
  const queryClient = useQueryClient();
  const updateMutation = useUpdateDeedCategory();
  const savedTarget = Math.floor(Number(existingConfig?.target));

  const [target, setTarget] = useState(
    savedTarget >= 1 && savedTarget <= MEMORIZATION_TARGET_MAX ? savedTarget : FIRST_TARGET,
  );
  const [schedule, setSchedule] = useState<Schedule>(() => {
    const saved = savedSchedule(existingConfig);
    // A habit of every day unless chosen days were saved.
    return saved.how === 'days' && existingConfig?.frequency ? saved : { ...saved, how: 'daily' };
  });
  const [known, setKnown] = useState<number[]>(() => asSurahs(existingConfig?.known));
  const [picking, setPicking] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);

  const knownAyahs = known.reduce((sum, surah) => sum + ayahsIn(surah), 0);

  function handleSubmit() {
    const days = schedulePayload(schedule);
    updateMutation.mutate(
      {
        user_deed_config_id: configId,
        key: 'memorization',
        memorization: {
          frequency: days.frequency,
          target,
          ...('target_days' in days ? { target_days: days.target_days } : {}),
          known,
        },
      },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: MEMORIZATION_KEY });
          setShowSuccess(true);
        },
        onError: alertChangeNotSaved,
      },
    );
  }

  return (
    <>
      <GoalConfigShell
        categoryKey="memorization"
        footer={
          <ThemedButton
            label={updateMutation.isPending ? '' : t('goalConfig.setTarget')}
            onPress={handleSubmit}
            disabled={!scheduleOk(schedule) || updateMutation.isPending}
            loading={updateMutation.isPending}
          />
        }
      >
        <View style={styles.section}>
          <ThemedText style={styles.title}>{t('memorization.setup.title')}</ThemedText>
          <ThemedText style={styles.subtitle}>{t('memorization.setup.hint')}</ThemedText>
          <Stepper
            value={target}
            text={t('memorization.ayahs', { count: target })}
            min={1}
            max={MEMORIZATION_TARGET_MAX}
            onChange={setTarget}
          />
          <ThemedText style={styles.subtitle}>{t('memorization.setup.revisionNote')}</ThemedText>
        </View>

        <SchedulePicker value={schedule} onChange={setSchedule} allowCount={false} />

        <View style={styles.section}>
          <ThemedText style={styles.sectionLabel}>{t('memorization.setup.known')}</ThemedText>
          <ThemedText style={styles.subtitle}>{t('memorization.setup.knownHint')}</ThemedText>
          <Pressable style={styles.row} onPress={() => setPicking(true)} accessibilityRole="button">
            <ThemedText style={styles.rowText}>
              {known.length === 0
                ? t('memorization.setup.knownNone')
                : `${t('memorization.surahs', { count: known.length })} · ${t('memorization.ayahs', { count: knownAyahs })}`}
            </ThemedText>
            <Ionicons name="chevron-forward" size={18} color={Palette.base400} />
          </Pressable>
        </View>
      </GoalConfigShell>

      <KnownSurahsSheet visible={picking} selected={known} onChange={setKnown} onClose={() => setPicking(false)} />

      <SuccessModal
        visible={showSuccess}
        title={t('goalConfig.targetSet', { name: t('goals.memorization') })}
        onDone={() => {
          setShowSuccess(false);
          router.back();
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  section: { paddingHorizontal: Spacing.lg, gap: Spacing.sm },
  title: { fontFamily: Fonts.bold, fontSize: FontSizes.lg, lineHeight: 26, color: Palette.white },
  sectionLabel: { fontFamily: Fonts.medium, fontSize: FontSizes.sm, color: Palette.base300 },
  subtitle: { fontFamily: Fonts.regular, fontSize: FontSizes.sm, color: Palette.base400 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
    backgroundColor: Palette.primaryShade1,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
  },
  rowText: { flex: 1, fontFamily: Fonts.medium, fontSize: FontSizes.md, color: Palette.white },
});
