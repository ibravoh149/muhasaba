import { useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { useRouter } from 'expo-router';

import { MaterialCommunityIcons } from '@expo/vector-icons';

import { TimePickerSheet } from '@/components/questionnaire/time-picker-sheet';
import { SelectOption } from '@/components/select-option';
import { ThemedButton } from '@/components/themed-button';
import { ThemedText } from '@/components/themed-text';
import { BorderRadius, Fonts, FontSizes, Palette, Spacing } from '@/constants/theme';
import { useUpdateDeedCategory } from '@/hooks/use-deed-configs';
import i18n from '@/i18n';
import {
  ADHKAR_ICONS,
  ADHKAR_SETS,
  type AdhkarSetKey,
  chosenSets,
  REMINDER_DEFAULTS,
  type ReminderTime,
} from '@/lib/adhkar';
import { registerForPushNotifications, requestNotificationPermission } from '@/lib/notifications';
import { DeedFrequency } from '@/types/deed';

import { GoalConfigShell } from './goal-config-shell';
import { SuccessModal } from './success-modal';

const WEEK = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'] as const;
const DEFAULT_SETS: AdhkarSetKey[] = ['morning', 'evening'];

type Reminders = Partial<Record<AdhkarSetKey, ReminderTime>>;
type SavedAdhkar = { frequency?: string; target_days?: string[]; reminders?: Reminders | null };

function timeLabel(time: ReminderTime): string {
  return new Intl.DateTimeFormat(i18n.language, { hour: 'numeric', minute: '2-digit' }).format(
    new Date(2023, 0, 1, time.hour, time.minute),
  );
}

function dayLabel(index: number): string {
  // 1 Jan 2023 was a Sunday, so index 0 is Sunday.
  return new Intl.DateTimeFormat(i18n.language, { weekday: 'short' }).format(new Date(2023, 0, 1 + index));
}

export function AdhkarConfig({
  configId,
  existingConfig,
}: Readonly<{ configId: string; existingConfig?: Record<string, unknown> }>) {
  const { t } = useTranslation();
  const router = useRouter();
  const updateMutation = useUpdateDeedCategory();
  const saved = existingConfig as SavedAdhkar | undefined;
  const savedCustom = saved?.frequency === DeedFrequency.Weekly && !!saved.target_days?.length;

  const [sets, setSets] = useState<Set<AdhkarSetKey>>(() => {
    const chosen = chosenSets(existingConfig);
    return new Set(chosen.length > 0 ? chosen : DEFAULT_SETS);
  });
  const [custom, setCustom] = useState(savedCustom);
  const [days, setDays] = useState<Set<string>>(() => new Set(savedCustom ? saved?.target_days : []));
  const [reminders, setReminders] = useState<Reminders>(() => ({ ...saved?.reminders }));
  const [pickerFor, setPickerFor] = useState<AdhkarSetKey | null>(null);
  const [showSuccess, setShowSuccess] = useState(false);

  const remindable = ADHKAR_SETS.filter((key) => sets.has(key) && REMINDER_DEFAULTS[key]);
  const pickerTime = (pickerFor && (reminders[pickerFor] ?? REMINDER_DEFAULTS[pickerFor])) || { hour: 6, minute: 30 };

  function toggleReminder(key: AdhkarSetKey) {
    setReminders((prev) => {
      const next = { ...prev };
      if (next[key]) delete next[key];
      else next[key] = REMINDER_DEFAULTS[key];
      return next;
    });
  }

  const canSubmit = sets.size > 0 && (!custom || days.size > 0);

  function toggle<T>(update: (fn: (prev: Set<T>) => Set<T>) => void, key: T) {
    update((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  async function handleSubmit() {
    const chosenReminders = Object.fromEntries(remindable.map((key) => [key, reminders[key] ?? null]));
    await updateMutation.mutateAsync({
      user_deed_config_id: configId,
      key: 'adhkar',
      adhkar: {
        sets: ADHKAR_SETS.filter((key) => sets.has(key)),
        frequency: custom ? DeedFrequency.Weekly : DeedFrequency.Daily,
        target_days: custom ? WEEK.filter((d) => days.has(d)) : [...WEEK],
        reminders: chosenReminders,
      },
    });
    if (remindable.some((key) => reminders[key])) {
      // The reminder is a push from the server, so this phone has to be allowed and known.
      const granted = await requestNotificationPermission().catch(() => false);
      if (granted) void registerForPushNotifications().catch(() => {});
      else {
        Alert.alert(t('goalConfig.adhkarSetup.notificationsOffTitle'), t('goalConfig.adhkarSetup.notificationsOffBody'), [
          { text: t('common.ok'), onPress: () => setShowSuccess(true) },
        ]);
        return;
      }
    }
    setShowSuccess(true);
  }

  return (
    <>
      <GoalConfigShell
        categoryKey="adhkar"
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
          <ThemedText style={styles.sectionLabel}>{t('goalConfig.adhkarSetup.whichQuestion')}</ThemedText>
          <ThemedText style={styles.subtitle}>{t('goalConfig.adhkarSetup.whichSubtitle')}</ThemedText>
          <View style={styles.list}>
            {ADHKAR_SETS.map((key) => (
              <SelectOption
                key={key}
                multiSelect
                label={t(`adhkar.sets.${key}`)}
                description={t(`adhkar.setHints.${key}`)}
                icon={<MaterialCommunityIcons name={ADHKAR_ICONS[key] as never} size={22} color={Palette.accent} />}
                selected={sets.has(key)}
                onPress={() => toggle(setSets, key)}
              />
            ))}
          </View>
          {sets.size === 0 ? (
            <ThemedText style={styles.subtitle}>{t('goalConfig.adhkarSetup.pickASet')}</ThemedText>
          ) : null}
        </View>

        <View style={styles.section}>
          <ThemedText style={styles.sectionLabel}>{t('goalConfig.adhkarSetup.whenQuestion')}</ThemedText>
          <View style={styles.list}>
            <SelectOption
              label={t('goalConfig.fastingSetup.everyDay')}
              selected={!custom}
              onPress={() => setCustom(false)}
            />
            <SelectOption
              label={t('goalConfig.fastingSetup.custom')}
              description={t('goalConfig.fastingSetup.customHint')}
              selected={custom}
              onPress={() => setCustom(true)}
            />
          </View>
          {custom ? (
            <>
              <View style={styles.days}>
                {WEEK.map((day, index) => {
                  const on = days.has(day);
                  return (
                    <Pressable
                      key={day}
                      style={[styles.day, on && styles.dayOn]}
                      onPress={() => toggle(setDays, day)}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: on }}
                    >
                      <ThemedText style={[styles.dayText, on && styles.dayTextOn]}>{dayLabel(index)}</ThemedText>
                    </Pressable>
                  );
                })}
              </View>
              {days.size === 0 ? (
                <ThemedText style={styles.subtitle}>{t('goalConfig.fastingSetup.pickADay')}</ThemedText>
              ) : null}
            </>
          ) : null}
        </View>

        {remindable.length > 0 ? (
          <View style={styles.section}>
            <ThemedText style={styles.sectionLabel}>{t('goalConfig.adhkarSetup.remindersTitle')}</ThemedText>
            <ThemedText style={styles.subtitle}>{t('goalConfig.adhkarSetup.remindersHint')}</ThemedText>
            <View style={styles.list}>
              {remindable.map((key) => {
                const time = reminders[key];
                return (
                  <View key={key} style={styles.reminder}>
                    <SelectOption
                      multiSelect
                      label={t(`adhkar.sets.${key}`)}
                      description={time ? undefined : t('goalConfig.adhkarSetup.noReminder')}
                      selected={!!time}
                      onPress={() => toggleReminder(key)}
                    />
                    {time ? (
                      <Pressable style={styles.timeRow} onPress={() => setPickerFor(key)} accessibilityRole="button">
                        <ThemedText style={styles.timeLabel}>{t('goalConfig.fastingSetup.sahurTime')}</ThemedText>
                        <ThemedText style={styles.timeValue}>{timeLabel(time)}</ThemedText>
                      </Pressable>
                    ) : null}
                  </View>
                );
              })}
            </View>
          </View>
        ) : null}

        <View style={styles.section}>
          <ThemedText style={styles.credit}>{t('goalConfig.adhkarSetup.credit')}</ThemedText>
        </View>
      </GoalConfigShell>

      <TimePickerSheet
        visible={pickerFor !== null}
        onClose={() => setPickerFor(null)}
        value={new Date(2023, 0, 1, pickerTime.hour, pickerTime.minute)}
        onChange={(date) => {
          if (pickerFor) setReminders((prev) => ({ ...prev, [pickerFor]: { hour: date.getHours(), minute: date.getMinutes() } }));
        }}
      />

      <SuccessModal
        visible={showSuccess}
        title={t('goalConfig.targetSet', { name: t('goals.adhkar') })}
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
  sectionLabel: { fontFamily: Fonts.medium, fontSize: FontSizes.sm, color: Palette.base300 },
  subtitle: { fontFamily: Fonts.regular, fontSize: FontSizes.sm, color: Palette.base400 },
  list: { gap: 2 },
  days: { flexDirection: 'row', gap: Spacing.xs },
  day: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.md,
    backgroundColor: Palette.primaryShade1,
  },
  dayOn: { backgroundColor: Palette.primary },
  dayText: { fontFamily: Fonts.regular, fontSize: FontSizes.xs, color: Palette.base400 },
  dayTextOn: { fontFamily: Fonts.semiBold, color: Palette.white },
  reminder: { gap: Spacing.xs },
  timeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Palette.base700,
    borderRadius: BorderRadius.md,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.md,
    marginBottom: Spacing.sm,
  },
  timeLabel: { fontFamily: Fonts.regular, fontSize: FontSizes.md, color: Palette.base300 },
  timeValue: { fontFamily: Fonts.semiBold, fontSize: FontSizes.md, color: Palette.white },
  credit: { fontFamily: Fonts.regular, fontSize: FontSizes.xs, lineHeight: 18, color: Palette.base500 },
  errorText: { fontFamily: Fonts.regular, fontSize: FontSizes.sm, color: '#E05252', textAlign: 'center' },
});
