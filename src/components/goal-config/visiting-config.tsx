import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { useRouter } from 'expo-router';

import { Ionicons } from '@expo/vector-icons';

import { SelectOption } from '@/components/select-option';
import { ThemedButton } from '@/components/themed-button';
import { ThemedText } from '@/components/themed-text';
import { BorderRadius, Fonts, FontSizes, Palette, Spacing } from '@/constants/theme';
import { useUpdateDeedCategory } from '@/hooks/use-deed-configs';
import { COUNT_MAX, type Period } from '@/lib/alms';
import { alertChangeNotSaved } from '@/lib/log-error';

import { GoalConfigShell } from './goal-config-shell';
import { SuccessModal } from './success-modal';

const PERIODS: Period[] = ['week', 'month'];
type Saved = { target?: number | string; period?: string; overdue?: string; frequency?: string };

export function VisitingConfig({
  configId,
  existingConfig,
}: Readonly<{ configId: string; existingConfig?: Record<string, unknown> }>) {
  const { t } = useTranslation();
  const router = useRouter();
  const updateMutation = useUpdateDeedCategory();
  const saved = (existingConfig?.frequency === 'count' ? existingConfig : undefined) as Saved | undefined;
  const savedTimes = Math.floor(Number(saved?.target));

  const [period, setPeriod] = useState<Period>(saved?.period === 'week' ? 'week' : 'month');
  const [times, setTimes] = useState(savedTimes >= 1 ? savedTimes : 4);
  const [drop, setDrop] = useState(saved?.overdue === 'drop');
  const [showSuccess, setShowSuccess] = useState(false);
  const shown = Math.min(times, COUNT_MAX[period]);

  function handleSubmit() {
    updateMutation.mutate(
      {
        user_deed_config_id: configId,
        key: 'visitation',
        visitation: { target: shown, period, overdue: drop ? 'drop' : 'roll' },
      },
      { onSuccess: () => setShowSuccess(true), onError: alertChangeNotSaved },
    );
  }

  return (
    <>
      <GoalConfigShell
        categoryKey="visitation"
        footer={
          <ThemedButton
            label={updateMutation.isPending ? '' : t('goalConfig.setTarget')}
            onPress={handleSubmit}
            disabled={updateMutation.isPending}
            loading={updateMutation.isPending}
          />
        }
      >
        <View style={styles.section}>
          <ThemedText style={styles.title}>{t('visiting.setup.title')}</ThemedText>
          <ThemedText style={styles.subtitle}>{t('visiting.setup.who')}</ThemedText>
        </View>

        <View style={styles.section}>
          <ThemedText style={styles.sectionLabel}>{t('visiting.setup.count')}</ThemedText>
          <View style={styles.list}>
            {PERIODS.map((value) => (
              <SelectOption
                key={value}
                label={t(`alms.setup.each_${value}`)}
                selected={period === value}
                onPress={() => setPeriod(value)}
              />
            ))}
          </View>
          <View style={styles.stepper}>
            <Pressable
              style={[styles.step, shown <= 1 && styles.stepOff]}
              disabled={shown <= 1}
              onPress={() => setTimes(shown - 1)}
              accessibilityRole="button"
              accessibilityLabel={t('kinship.fewer')}
            >
              <Ionicons name="remove" size={22} color={Palette.white} />
            </Pressable>
            <ThemedText style={styles.count}>{t(`visiting.visits_${period}`, { count: shown })}</ThemedText>
            <Pressable
              style={[styles.step, shown >= COUNT_MAX[period] && styles.stepOff]}
              disabled={shown >= COUNT_MAX[period]}
              onPress={() => setTimes(shown + 1)}
              accessibilityRole="button"
              accessibilityLabel={t('kinship.more')}
            >
              <Ionicons name="add" size={22} color={Palette.white} />
            </Pressable>
          </View>
          <ThemedText style={styles.subtitle}>{t('visiting.setup.noFixedDays')}</ThemedText>
        </View>

        <View style={styles.section}>
          <ThemedText style={styles.sectionLabel}>{t('visiting.setup.missedTitle')}</ThemedText>
          <View style={styles.list}>
            <SelectOption
              label={t('visiting.setup.missedRoll')}
              description={t('visiting.setup.missedRollHint')}
              selected={!drop}
              onPress={() => setDrop(false)}
            />
            <SelectOption
              label={t('visiting.setup.missedDrop')}
              description={t('visiting.setup.missedDropHint')}
              selected={drop}
              onPress={() => setDrop(true)}
            />
          </View>
        </View>
      </GoalConfigShell>

      <SuccessModal
        visible={showSuccess}
        title={t('goalConfig.targetSet', { name: t('goals.visitation') })}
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
  list: { gap: 2 },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Palette.primaryShade1,
    borderRadius: BorderRadius.lg,
    padding: Spacing.sm,
  },
  step: {
    width: 44,
    height: 44,
    borderRadius: BorderRadius.full,
    backgroundColor: Palette.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepOff: { opacity: 0.35 },
  count: { fontFamily: Fonts.semiBold, fontSize: FontSizes.md, color: Palette.white },
});
