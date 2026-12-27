import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Ionicons } from '@expo/vector-icons';

import { SelectOption } from '@/components/select-option';
import { ThemedText } from '@/components/themed-text';
import { BorderRadius, Fonts, FontSizes, Palette, Spacing } from '@/constants/theme';
import i18n from '@/i18n';
import { COUNT_MAX, type Period } from '@/lib/alms';
import { DeedFrequency } from '@/types/deed';

const WEEK = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'] as const;
const PERIODS: Period[] = ['week', 'month'];

/** How often a goal is met: every day, on chosen days, or a number of times each week or month. */
export type Schedule = { how: 'daily' | 'days' | 'count'; days: string[]; period: Period; times: number };

type Saved = { frequency?: string; target?: number | string; period?: string | null; target_days?: string[] };

export const asPeriod = (value: unknown): Period => (value === 'week' ? 'week' : 'month');

/** The schedule a saved goal has; a goal not yet set up starts on Fridays. */
export function savedSchedule(saved: Saved | undefined): Schedule {
  const times = Math.floor(Number(saved?.target));
  const onDays = saved?.frequency === DeedFrequency.Weekly && !!saved.target_days?.length;
  let how: Schedule['how'] = saved ? 'daily' : 'days';
  if (saved?.frequency === DeedFrequency.Count) how = 'count';
  else if (onDays) how = 'days';
  return {
    how,
    days: onDays ? (saved?.target_days ?? []) : ['fri'],
    period: asPeriod(saved?.period),
    times: saved?.frequency === DeedFrequency.Count && times >= 1 ? times : 4,
  };
}

export const scheduleOk = (schedule: Schedule) => schedule.how !== 'days' || schedule.days.length > 0;

const shownTimes = (schedule: Schedule) => Math.min(schedule.times, COUNT_MAX[schedule.period]);

/** The schedule as the server takes it. */
export function schedulePayload(schedule: Schedule) {
  if (schedule.how === 'count') {
    return { frequency: DeedFrequency.Count, target: shownTimes(schedule), period: schedule.period };
  }
  if (schedule.how === 'days') {
    return { frequency: DeedFrequency.Weekly, target_days: WEEK.filter((d) => schedule.days.includes(d)) };
  }
  return { frequency: DeedFrequency.Daily };
}

function dayLabel(index: number): string {
  // 1 Jan 2023 was a Sunday, so index 0 is Sunday.
  return new Intl.DateTimeFormat(i18n.language, { weekday: 'short' }).format(new Date(2023, 0, 1 + index));
}

export function PeriodChips({ value, onChange }: Readonly<{ value: Period; onChange: (period: Period) => void }>) {
  const { t } = useTranslation();
  return (
    <View style={styles.chips}>
      {PERIODS.map((period) => {
        const on = value === period;
        return (
          <Pressable
            key={period}
            style={[styles.chip, on && styles.chipOn]}
            onPress={() => onChange(period)}
            accessibilityRole="radio"
            accessibilityState={{ selected: on }}
          >
            <ThemedText style={[styles.chipText, on && styles.chipTextOn]}>{t(`alms.setup.each_${period}`)}</ThemedText>
          </Pressable>
        );
      })}
    </View>
  );
}

export function SchedulePicker({
  value,
  onChange,
  allowCount = true,
}: Readonly<{
  value: Schedule;
  onChange: (next: Schedule) => void;
  /** Off for a goal that is done on set days only, never "a number of times". */
  allowCount?: boolean;
}>) {
  const { t } = useTranslation();
  const times = shownTimes(value);
  const toggleDay = (day: string) =>
    onChange({ ...value, days: value.days.includes(day) ? value.days.filter((d) => d !== day) : [...value.days, day] });

  return (
    <View style={styles.section}>
      <ThemedText style={styles.sectionLabel}>{t('alms.setup.howOften')}</ThemedText>
      <View style={styles.list}>
        <SelectOption
          label={t('goalConfig.fastingSetup.everyDay')}
          selected={value.how === 'daily'}
          onPress={() => onChange({ ...value, how: 'daily' })}
        />
        <SelectOption
          label={t('alms.setup.chosenDays')}
          description={t('alms.setup.chosenDaysHint')}
          selected={value.how === 'days'}
          onPress={() => onChange({ ...value, how: 'days' })}
        />
        {allowCount ? (
          <SelectOption
            label={t('alms.setup.numberOfTimes')}
            description={t('alms.setup.numberOfTimesHint')}
            selected={value.how === 'count'}
            onPress={() => onChange({ ...value, how: 'count' })}
          />
        ) : null}
      </View>
      {value.how === 'days' ? (
        <>
          <View style={styles.days}>
            {WEEK.map((day, index) => {
              const on = value.days.includes(day);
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
          {value.days.length === 0 ? (
            <ThemedText style={styles.subtitle}>{t('goalConfig.fastingSetup.pickADay')}</ThemedText>
          ) : null}
        </>
      ) : null}
      {value.how === 'count' ? (
        <>
          <PeriodChips value={value.period} onChange={(period) => onChange({ ...value, period })} />
          <View style={styles.stepper}>
            <Pressable
              style={[styles.step, times <= 1 && styles.stepOff]}
              disabled={times <= 1}
              onPress={() => onChange({ ...value, times: times - 1 })}
              accessibilityRole="button"
              accessibilityLabel={t('kinship.fewer')}
            >
              <Ionicons name="remove" size={22} color={Palette.white} />
            </Pressable>
            <ThemedText style={styles.count}>{t(`alms.times_${value.period}`, { count: times })}</ThemedText>
            <Pressable
              style={[styles.step, times >= COUNT_MAX[value.period] && styles.stepOff]}
              disabled={times >= COUNT_MAX[value.period]}
              onPress={() => onChange({ ...value, times: times + 1 })}
              accessibilityRole="button"
              accessibilityLabel={t('kinship.more')}
            >
              <Ionicons name="add" size={22} color={Palette.white} />
            </Pressable>
          </View>
        </>
      ) : null}
    </View>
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
  chips: { flexDirection: 'row', gap: Spacing.sm },
  chip: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.full,
    backgroundColor: Palette.primaryShade1,
  },
  chipOn: { backgroundColor: Palette.primary },
  chipText: { fontFamily: Fonts.regular, fontSize: FontSizes.sm, color: Palette.base400 },
  chipTextOn: { fontFamily: Fonts.semiBold, color: Palette.white },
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
