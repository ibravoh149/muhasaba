import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { useRouter } from 'expo-router';

import { TimePickerSheet } from '@/components/questionnaire/time-picker-sheet';
import { SelectOption } from '@/components/select-option';
import { ThemedButton } from '@/components/themed-button';
import { ThemedText } from '@/components/themed-text';
import { BorderRadius, Fonts, FontSizes, Palette, Spacing } from '@/constants/theme';
import { useUpdateDeedCategory } from '@/hooks/use-deed-configs';
import i18n from '@/i18n';
import { DeedFrequency } from '@/types/deed';

import { GoalConfigShell } from './goal-config-shell';
import { SuccessModal } from './success-modal';

const WEEK = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'] as const;
const MON_THU = ['mon', 'thu'];
const DEFAULT_SAHUR = { hour: 4, minute: 30 };

type Mode = 'monThu' | 'daily' | 'custom';
type SavedFasting = {
  frequency?: string;
  target_days?: string[];
  sahur_time?: { hour: number; minute: number } | null;
};

function savedMode(saved: SavedFasting | undefined): Mode {
  if (!saved?.target_days?.length) return 'monThu';
  if (saved.frequency !== DeedFrequency.Weekly) return 'daily';
  const days = saved.target_days;
  return days.length === 2 && MON_THU.every((d) => days.includes(d)) ? 'monThu' : 'custom';
}

function dayLabel(index: number): string {
  // 1 Jan 2023 was a Sunday, so index 0 is Sunday.
  return new Intl.DateTimeFormat(i18n.language, { weekday: 'short' }).format(new Date(2023, 0, 1 + index));
}

function timeLabel(time: { hour: number; minute: number }): string {
  return new Intl.DateTimeFormat(i18n.language, { hour: 'numeric', minute: '2-digit' }).format(
    new Date(2023, 0, 1, time.hour, time.minute),
  );
}

export function FastingConfig({
  configId,
  existingConfig,
}: Readonly<{ configId: string; existingConfig?: Record<string, unknown> }>) {
  const { t } = useTranslation();
  const router = useRouter();
  const updateMutation = useUpdateDeedCategory();
  const saved = existingConfig as SavedFasting | undefined;

  const [mode, setMode] = useState<Mode>(() => savedMode(saved));
  const [customDays, setCustomDays] = useState<Set<string>>(
    () => new Set(savedMode(saved) === 'custom' ? saved?.target_days : []),
  );
  const [remind, setRemind] = useState(!!saved?.sahur_time);
  const [sahur, setSahur] = useState(saved?.sahur_time ?? DEFAULT_SAHUR);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);

  const canSubmit = mode !== 'custom' || customDays.size > 0;

  function toggleDay(day: string) {
    setCustomDays((prev) => {
      const next = new Set(prev);
      if (next.has(day)) next.delete(day);
      else next.add(day);
      return next;
    });
  }

  async function handleSubmit() {
    let days: string[] = [...WEEK];
    if (mode === 'monThu') days = MON_THU;
    else if (mode === 'custom') days = WEEK.filter((d) => customDays.has(d));
    await updateMutation.mutateAsync({
      user_deed_config_id: configId,
      key: 'fasting',
      fasting: {
        frequency: mode === 'daily' ? DeedFrequency.Daily : DeedFrequency.Weekly,
        target_days: days,
        sahur_time: remind ? sahur : null,
      },
    });
    setShowSuccess(true);
  }

  return (
    <>
      <GoalConfigShell
        categoryKey="fasting"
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
          <ThemedText style={styles.sectionLabel}>{t('goalConfig.fastingSetup.whenQuestion')}</ThemedText>
          <ThemedText style={styles.subtitle}>{t('goalConfig.fastingSetup.whenSubtitle')}</ThemedText>
          <View style={styles.list}>
            <SelectOption
              label={t('goalConfig.fastingSetup.monThu')}
              description={t('goalConfig.fastingSetup.monThuHint')}
              selected={mode === 'monThu'}
              onPress={() => setMode('monThu')}
            />
            <SelectOption
              label={t('goalConfig.fastingSetup.everyDay')}
              description={t('goalConfig.fastingSetup.everyDayHint')}
              selected={mode === 'daily'}
              onPress={() => setMode('daily')}
            />
            <SelectOption
              label={t('goalConfig.fastingSetup.custom')}
              description={t('goalConfig.fastingSetup.customHint')}
              selected={mode === 'custom'}
              onPress={() => setMode('custom')}
            />
          </View>
          {mode === 'custom' ? (
            <>
              <View style={styles.days}>
                {WEEK.map((day, index) => {
                  const on = customDays.has(day);
                  return (
                    <Pressable
                      key={day}
                      style={[styles.day, on && styles.dayOn]}
                      onPress={() => toggleDay(day)}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: on }}
                    >
                      <ThemedText style={[styles.dayText, on && styles.dayTextOn]}>{dayLabel(index)}</ThemedText>
                    </Pressable>
                  );
                })}
              </View>
              {customDays.size === 0 ? (
                <ThemedText style={styles.subtitle}>{t('goalConfig.fastingSetup.pickADay')}</ThemedText>
              ) : null}
            </>
          ) : null}
        </View>

        <View style={styles.section}>
          <ThemedText style={styles.sectionLabel}>{t('goalConfig.fastingSetup.sahurTitle')}</ThemedText>
          <SelectOption
            multiSelect
            label={t('goalConfig.fastingSetup.sahurToggle')}
            description={t('goalConfig.fastingSetup.sahurHint')}
            selected={remind}
            onPress={() => setRemind((v) => !v)}
          />
          {remind ? (
            <Pressable style={styles.timeRow} onPress={() => setPickerOpen(true)} accessibilityRole="button">
              <ThemedText style={styles.timeLabel}>{t('goalConfig.fastingSetup.sahurTime')}</ThemedText>
              <ThemedText style={styles.timeValue}>{timeLabel(sahur)}</ThemedText>
            </Pressable>
          ) : null}
        </View>
      </GoalConfigShell>

      <TimePickerSheet
        visible={pickerOpen}
        onClose={() => setPickerOpen(false)}
        value={new Date(2023, 0, 1, sahur.hour, sahur.minute)}
        onChange={(date) => setSahur({ hour: date.getHours(), minute: date.getMinutes() })}
      />

      <SuccessModal
        visible={showSuccess}
        title={t('goalConfig.targetSet', { name: t('goals.fasting') })}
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
  days: {
    flexDirection: 'row',
    gap: Spacing.xs,
  },
  day: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.md,
    backgroundColor: Palette.primaryShade1,
  },
  dayOn: {
    backgroundColor: Palette.primary,
  },
  dayText: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.xs,
    color: Palette.base400,
  },
  dayTextOn: {
    fontFamily: Fonts.semiBold,
    color: Palette.white,
  },
  timeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Palette.base700,
    borderRadius: BorderRadius.md,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.md,
  },
  timeLabel: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.md,
    color: Palette.base300,
  },
  timeValue: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.md,
    color: Palette.white,
  },
  errorText: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.sm,
    color: '#E05252',
    textAlign: 'center',
  },
});
