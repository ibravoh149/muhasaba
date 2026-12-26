import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { useRouter } from 'expo-router';

import { SelectOption } from '@/components/select-option';
import { ThemedButton } from '@/components/themed-button';
import { ThemedText } from '@/components/themed-text';
import { Fonts, FontSizes, Palette, Spacing } from '@/constants/theme';
import { useUpdateDeedCategory } from '@/hooks/use-deed-configs';
import { asActs, KINDNESS_ACTS, type KindnessAct } from '@/lib/kindness';
import { alertChangeNotSaved } from '@/lib/log-error';

import { GoalConfigShell } from './goal-config-shell';
import { savedSchedule, type Schedule, scheduleOk, schedulePayload, SchedulePicker } from './schedule-picker';
import { SuccessModal } from './success-modal';

export function KindnessConfig({
  configId,
  existingConfig,
}: Readonly<{ configId: string; existingConfig?: Record<string, unknown> }>) {
  const { t } = useTranslation();
  const router = useRouter();
  const updateMutation = useUpdateDeedCategory();
  const savedActs = asActs(existingConfig?.acts);
  // A goal with no acts yet was never set up, whatever else its row holds.
  const saved = savedActs.length > 0 ? existingConfig : undefined;

  const [acts, setActs] = useState<KindnessAct[]>(saved ? savedActs : [...KINDNESS_ACTS]);
  const [schedule, setSchedule] = useState<Schedule>(() => savedSchedule(saved));
  const [showSuccess, setShowSuccess] = useState(false);

  const canSubmit = acts.length > 0 && scheduleOk(schedule);
  const toggle = (act: KindnessAct) =>
    setActs(acts.includes(act) ? acts.filter((a) => a !== act) : KINDNESS_ACTS.filter((a) => a === act || acts.includes(a)));

  function handleSubmit() {
    updateMutation.mutate(
      { user_deed_config_id: configId, key: 'kindness', kindness: { ...schedulePayload(schedule), acts } },
      { onSuccess: () => setShowSuccess(true), onError: alertChangeNotSaved },
    );
  }

  return (
    <>
      <GoalConfigShell
        categoryKey="kindness"
        footer={
          <ThemedButton
            label={updateMutation.isPending ? '' : t('goalConfig.setTarget')}
            onPress={handleSubmit}
            disabled={!canSubmit || updateMutation.isPending}
            loading={updateMutation.isPending}
          />
        }
      >
        <View style={styles.section}>
          <ThemedText style={styles.title}>{t('kindness.setup.title')}</ThemedText>
          <ThemedText style={styles.subtitle}>{t('kindness.setup.hint')}</ThemedText>
          <View style={styles.list}>
            {KINDNESS_ACTS.map((act) => (
              <SelectOption
                key={act}
                multiSelect
                label={t(`kindness.acts.${act}`)}
                selected={acts.includes(act)}
                onPress={() => toggle(act)}
              />
            ))}
          </View>
          {acts.length === 0 ? <ThemedText style={styles.subtitle}>{t('kindness.setup.pickOne')}</ThemedText> : null}
        </View>

        <SchedulePicker value={schedule} onChange={setSchedule} />
      </GoalConfigShell>

      <SuccessModal
        visible={showSuccess}
        title={t('goalConfig.targetSet', { name: t('goals.kindness') })}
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
  subtitle: { fontFamily: Fonts.regular, fontSize: FontSizes.sm, color: Palette.base400 },
  list: { gap: 2 },
});
