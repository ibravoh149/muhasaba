import { useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { useRouter } from 'expo-router';

import { Ionicons } from '@expo/vector-icons';

import { TimePickerSheet } from '@/components/questionnaire/time-picker-sheet';
import { SelectOption } from '@/components/select-option';
import { ThemedButton } from '@/components/themed-button';
import { ThemedText } from '@/components/themed-text';
import { BorderRadius, Fonts, FontSizes, Palette, Spacing } from '@/constants/theme';
import { useUpdateDeedCategory } from '@/hooks/use-deed-configs';
import i18n from '@/i18n';
import { KIN_TARGET_MAX } from '@/lib/kinship';
import { registerForPushNotifications, requestNotificationPermission } from '@/lib/notifications';
import { DeedFrequency } from '@/types/deed';

import { GoalConfigShell } from './goal-config-shell';
import { SuccessModal } from './success-modal';

const WEEK = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'] as const;

type ReminderTime = { hour: number; minute: number };
type SavedKinship = {
  target?: number | string;
  frequency?: string;
  target_days?: string[];
  reminder?: ReminderTime | null;
};

const DEFAULT_REMINDER: ReminderTime = { hour: 17, minute: 0 };

function timeLabel(time: ReminderTime): string {
  return new Intl.DateTimeFormat(i18n.language, { hour: 'numeric', minute: '2-digit' }).format(
    new Date(2023, 0, 1, time.hour, time.minute),
  );
}

function dayLabel(index: number): string {
  // 1 Jan 2023 was a Sunday, so index 0 is Sunday.
  return new Intl.DateTimeFormat(i18n.language, { weekday: 'short' }).format(new Date(2023, 0, 1 + index));
}

export function KinshipConfig({
  configId,
  existingConfig,
}: Readonly<{ configId: string; existingConfig?: Record<string, unknown> }>) {
  const { t } = useTranslation();
  const router = useRouter();
  const updateMutation = useUpdateDeedCategory();
  const saved = existingConfig as SavedKinship | undefined;
  const savedCustom = saved?.frequency === DeedFrequency.Weekly && !!saved.target_days?.length;
  const savedTarget = Math.floor(Number(saved?.target));

  const [people, setPeople] = useState(savedTarget >= 1 && savedTarget <= KIN_TARGET_MAX ? savedTarget : 1);
  const [custom, setCustom] = useState(savedCustom);
  const [days, setDays] = useState<Set<string>>(() => new Set(savedCustom ? saved?.target_days : []));
  const [showSuccess, setShowSuccess] = useState(false);
  // Untouched, the reminder follows the saved goal, which can arrive after the screen opens.
  const [reminderEdit, setReminderEdit] = useState<ReminderTime | null | undefined>(undefined);
  const reminderEdited = reminderEdit !== undefined;
  const reminder = reminderEdited ? reminderEdit : (saved?.reminder ?? null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const pickerTime = reminder ?? DEFAULT_REMINDER;

  const canSubmit = !custom || days.size > 0;

  function toggleDay(day: string) {
    setDays((prev) => {
      const next = new Set(prev);
      if (next.has(day)) next.delete(day);
      else next.add(day);
      return next;
    });
  }

  async function handleSubmit() {
    await updateMutation.mutateAsync({
      user_deed_config_id: configId,
      key: 'kinship',
      kinship: {
        target: people,
        target_format: 'fixed',
        frequency: custom ? DeedFrequency.Weekly : DeedFrequency.Daily,
        target_days: custom ? WEEK.filter((d) => days.has(d)) : [...WEEK],
        ...(reminderEdited ? { reminder } : {}),
      },
    });
    if (reminder && reminderEdited) {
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
        categoryKey="kinship"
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
          <ThemedText style={styles.sectionLabel}>{t('kinship.setup.howMany')}</ThemedText>
          <ThemedText style={styles.subtitle}>{t('kinship.setup.howManyHint')}</ThemedText>
          <View style={styles.stepper}>
            <Pressable
              style={[styles.step, people <= 1 && styles.stepOff]}
              disabled={people <= 1}
              onPress={() => setPeople((n) => n - 1)}
              accessibilityRole="button"
              accessibilityLabel={t('kinship.fewer')}
            >
              <Ionicons name="remove" size={22} color={Palette.white} />
            </Pressable>
            <ThemedText style={styles.count}>{t('kinship.people', { count: people })}</ThemedText>
            <Pressable
              style={[styles.step, people >= KIN_TARGET_MAX && styles.stepOff]}
              disabled={people >= KIN_TARGET_MAX}
              onPress={() => setPeople((n) => n + 1)}
              accessibilityRole="button"
              accessibilityLabel={t('kinship.more')}
            >
              <Ionicons name="add" size={22} color={Palette.white} />
            </Pressable>
          </View>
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
                      onPress={() => toggleDay(day)}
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

        <View style={styles.section}>
          <ThemedText style={styles.sectionLabel}>{t('kinship.setup.reminderTitle')}</ThemedText>
          <SelectOption
            multiSelect
            label={t('kinship.setup.remindMe')}
            description={t(reminder ? 'kinship.setup.reminderHint' : 'goalConfig.adhkarSetup.noReminder')}
            selected={!!reminder}
            onPress={() => setReminderEdit(reminder ? null : DEFAULT_REMINDER)}
          />
          {reminder ? (
            <Pressable style={styles.timeRow} onPress={() => setPickerOpen(true)} accessibilityRole="button">
              <ThemedText style={styles.subtitle}>{t('kinship.setup.reminderTime')}</ThemedText>
              <ThemedText style={styles.timeValue}>{timeLabel(reminder)}</ThemedText>
            </Pressable>
          ) : null}
        </View>

        <View style={styles.section}>
          <ThemedText style={styles.subtitle}>{t('kinship.setup.peopleHint')}</ThemedText>
          <ThemedButton
            label={t('kinship.manage')}
            variant="secondary"
            onPress={() => router.push('/(screens)/kin-contacts')}
          />
        </View>
      </GoalConfigShell>

      <TimePickerSheet
        visible={pickerOpen}
        onClose={() => setPickerOpen(false)}
        value={new Date(2023, 0, 1, pickerTime.hour, pickerTime.minute)}
        onChange={(date) => setReminderEdit({ hour: date.getHours(), minute: date.getMinutes() })}
      />

      <SuccessModal
        visible={showSuccess}
        title={t('goalConfig.targetSet', { name: t('goals.kinship') })}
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
  count: { fontFamily: Fonts.semiBold, fontSize: FontSizes.lg, color: Palette.white },
  days: { flexDirection: 'row', gap: Spacing.xs },
  day: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.md,
    backgroundColor: Palette.primaryShade1,
  },
  timeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Palette.base700,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
  },
  timeValue: { fontFamily: Fonts.semiBold, fontSize: FontSizes.sm, color: Palette.white },
  dayOn: { backgroundColor: Palette.primary },
  dayText: { fontFamily: Fonts.regular, fontSize: FontSizes.xs, color: Palette.base400 },
  dayTextOn: { fontFamily: Fonts.semiBold, color: Palette.white },
  errorText: { fontFamily: Fonts.regular, fontSize: FontSizes.sm, color: '#E05252', textAlign: 'center' },
});
