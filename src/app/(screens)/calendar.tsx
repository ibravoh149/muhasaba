import { useCallback, useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Stack } from 'expo-router';

import { Ionicons } from '@expo/vector-icons';

import { scoreToColor } from '@/components/activity-heatmap';
import { ThemedText } from '@/components/themed-text';
import { BorderRadius, Fonts, FontSizes, Palette, Spacing } from '@/constants/theme';
import { useMonthlyActivity, useRangeActivity } from '@/hooks/use-activity';
import { hijriDaysInMonth, hijriMonthStart, toHijri } from '@/lib/hijri';
import { flipInRtl } from '@/lib/rtl';

function dateKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function chunk<T>(arr: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}

function buildCells(startWeekday: number, daysInMonth: number): (number | null)[] {
  const cells: (number | null)[] = [
    ...Array<null>(startWeekday).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

function CalendarGrid({
  startWeekday,
  daysInMonth,
  selectedDay,
  todayDay,
  dayScores,
  onDayPress,
}: Readonly<{
  startWeekday: number;
  daysInMonth: number;
  selectedDay: number | null;
  todayDay: number | null;
  /** Day of the month → how much of that day's goals were done (0–1). */
  dayScores: Record<number, number>;
  onDayPress: (day: number) => void;
}>) {
  const { i18n } = useTranslation();
  const dayLabels = useMemo(
    () =>
      Array.from({ length: 7 }, (_, i) =>
        new Intl.DateTimeFormat(i18n.language, { weekday: 'short' })
          .format(new Date(2024, 0, 7 + i))
          .toUpperCase()
          .slice(0, 3),
      ),
    [i18n.language],
  );
  const weeks = useMemo(
    () => chunk(buildCells(startWeekday, daysInMonth), 7),
    [startWeekday, daysInMonth],
  );

  return (
    <View style={styles.grid}>
      <View style={styles.weekRow}>
        {dayLabels.map(d => (
          <ThemedText key={d} style={styles.weekLabel}>{d}</ThemedText>
        ))}
      </View>
      {weeks.map((week, wi) => (
        <View key={wi} style={styles.weekRow}>
          {week.map((day, di) => {
            const isSelected = day !== null && day === selectedDay;
            const isToday = day !== null && day === todayDay && selectedDay === null;
            return (
              <Pressable
                key={di}
                style={[
                  styles.dayCell,
                  !day && styles.dayCellEmpty,
                  isSelected && styles.dayCellSelected,
                  isToday && styles.dayCellToday,
                ]}
                onPress={() => day && onDayPress(day)}
                disabled={!day}
              >
                <ThemedText
                  style={[
                    styles.dayText,
                    isSelected && styles.dayTextSelected,
                    isToday && styles.dayTextToday,
                  ]}
                >
                  {day ?? ''}
                </ThemedText>
                {day !== null && dayScores[day] > 0 ? (
                  <View style={[styles.dayDot, { backgroundColor: scoreToColor(dayScores[day]) }]} />
                ) : null}
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

function MonthPickerModal({
  visible,
  months,
  yearLabel,
  selectedIndex,
  onSelect,
  onClose,
}: Readonly<{
  visible: boolean;
  months: readonly string[];
  yearLabel: string;
  selectedIndex: number;
  onSelect: (index: number) => void;
  onClose: () => void;
}>) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} animationType="slide" statusBarTranslucent transparent>
      <View style={[styles.pickerRoot, { paddingTop: insets.top }]}>
        <View style={styles.pickerHeader}>
          <Pressable onPress={onClose} hitSlop={8}>
            <Ionicons name="chevron-back" size={24} color={Palette.white} style={flipInRtl} />
          </Pressable>
          <Pressable style={styles.pickerTitleRow} onPress={onClose}>
            <ThemedText style={styles.pickerTitle}>{yearLabel}</ThemedText>
            <Ionicons name="chevron-up" size={16} color={Palette.base400} />
          </Pressable>
          <View style={{ width: 24 }} />
        </View>

        <ScrollView contentContainerStyle={styles.pickerList}>
          {months.map((month, i) => {
            const isSelected = i === selectedIndex;
            return (
              <Pressable
                key={month}
                style={({ pressed }) => [
                  styles.pickerItem,
                  isSelected && styles.pickerItemSelected,
                  pressed && styles.pickerItemPressed,
                ]}
                onPress={() => { onSelect(i); onClose(); }}
              >
                <ThemedText
                  style={[styles.pickerItemText, isSelected && styles.pickerItemTextSelected]}
                >
                  {month}
                </ThemedText>
                {isSelected && (
                  <Ionicons name="checkmark" size={18} color={Palette.accent} />
                )}
              </Pressable>
            );
          })}
        </ScrollView>
      </View>
    </Modal>
  );
}

export default function CalendarScreen() {
  const { t, i18n } = useTranslation();

  const today = useMemo(() => new Date(), []);
  const todayHijri = useMemo(() => toHijri(today), [today]);

  const hijriMonthNames = useMemo(
    () => Array.from({ length: 12 }, (_, i) => t(`calendar.hijriMonths.${i + 1}`)),
    [t],
  );
  const gregMonthNames = useMemo(
    () => Array.from({ length: 12 }, (_, i) =>
      new Intl.DateTimeFormat(i18n.language, { month: 'long' }).format(new Date(2024, i, 1)),
    ),
    [i18n.language],
  );

  const [viewDate, setViewDate] = useState(today);
  const [hijriPicker, setHijriPicker] = useState(false);
  const [gregPicker, setGregPicker] = useState(false);

  const gregYear = viewDate.getFullYear();
  const gregMonth = viewDate.getMonth();
  const gregFirstDay = useMemo(() => new Date(gregYear, gregMonth, 1), [gregYear, gregMonth]);
  const gregDaysInMonth = useMemo(
    () => new Date(gregYear, gregMonth + 1, 0).getDate(),
    [gregYear, gregMonth],
  );
  const gregStartWeekday = gregFirstDay.getDay();
  const gregTodayDay =
    today.getFullYear() === gregYear && today.getMonth() === gregMonth
      ? today.getDate()
      : null;

  // Hijri calendar state
  const viewHijri = useMemo(() => toHijri(viewDate), [viewDate]);
  const hijriStart = useMemo(
    () => hijriMonthStart(viewHijri.year, viewHijri.month),
    [viewHijri.year, viewHijri.month],
  );
  const hijriDays = useMemo(
    () => hijriDaysInMonth(viewHijri.year, viewHijri.month),
    [viewHijri.year, viewHijri.month],
  );
  const hijriStartWeekday = hijriStart.getDay();
  const hijriTodayDay =
    todayHijri.year === viewHijri.year && todayHijri.month === viewHijri.month
      ? todayHijri.day
      : null;

  const gregActivity = useMonthlyActivity(gregYear, gregMonth).data;
  const gregScores = useMemo(() => {
    const scores: Record<number, number> = {};
    for (const [date, score] of Object.entries(gregActivity)) scores[Number(date.slice(8))] = score;
    return scores;
  }, [gregActivity]);

  const hijriEnd = useMemo(() => {
    const end = new Date(hijriStart);
    end.setDate(end.getDate() + hijriDays - 1);
    return end;
  }, [hijriStart, hijriDays]);
  const hijriActivity = useRangeActivity(dateKey(hijriStart), dateKey(hijriEnd)).data;
  const hijriScores = useMemo(() => {
    const scores: Record<number, number> = {};
    for (let day = 1; day <= hijriDays; day++) {
      const date = new Date(hijriStart);
      date.setDate(date.getDate() + day - 1);
      const score = hijriActivity[dateKey(date)];
      if (score !== undefined) scores[day] = score;
    }
    return scores;
  }, [hijriActivity, hijriStart, hijriDays]);

  const [selectedGregDay, setSelectedGregDay] = useState<number | null>(null);
  const [selectedHijriDay, setSelectedHijriDay] = useState<number | null>(null);

  const handleGregDayPress = useCallback(
    (day: number) => {
      setSelectedGregDay(day);
      setSelectedHijriDay(null);
      const pressed = new Date(gregYear, gregMonth, day);
      const h = toHijri(pressed);
      setViewDate(pressed);
      setSelectedHijriDay(h.day);
    },
    [gregYear, gregMonth],
  );

  const handleHijriDayPress = useCallback(
    (day: number) => {
      setSelectedHijriDay(day);
      setSelectedGregDay(null);
      const pressed = new Date(hijriStart);
      pressed.setDate(hijriStart.getDate() + day - 1);
      setViewDate(pressed);
      setSelectedGregDay(pressed.getDate());
    },
    [hijriStart],
  );

  function navigateGreg(dir: 1 | -1) {
    const next = new Date(gregYear, gregMonth + dir, 1);
    setViewDate(next);
    setSelectedGregDay(null);
    setSelectedHijriDay(null);
  }

  function navigateHijri(dir: 1 | -1) {
    let nextMonth = viewHijri.month + dir;
    let nextYear = viewHijri.year;
    if (nextMonth < 1) { nextMonth = 12; nextYear -= 1; }
    if (nextMonth > 12) { nextMonth = 1; nextYear += 1; }
    const nextStart = hijriMonthStart(nextYear, nextMonth);
    setViewDate(nextStart);
    setSelectedGregDay(null);
    setSelectedHijriDay(null);
  }

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <Stack.Screen options={{ title: t('calendar.title') }} />

      <View style={styles.calendarSection}>
        <ThemedText style={styles.calendarSectionLabel}>{t('calendar.hijriCalendar')}</ThemedText>

        <View style={styles.calendarCard}>
          <View style={styles.monthNav}>
            <Pressable style={styles.chevronRing} onPress={() => navigateHijri(-1)} hitSlop={8}>
              <Ionicons name="chevron-back" size={16} color={Palette.white} style={flipInRtl} />
            </Pressable>

            <Pressable style={styles.monthTitleRow} onPress={() => setHijriPicker(true)}>
              <ThemedText style={styles.monthTitle}>
                {t(`calendar.hijriMonths.${viewHijri.month}`)}
              </ThemedText>
              <Ionicons name="chevron-down" size={14} color={Palette.base400} />
            </Pressable>

            <Pressable style={styles.chevronRing} onPress={() => navigateHijri(1)} hitSlop={8}>
              <Ionicons name="chevron-forward" size={16} color={Palette.white} style={flipInRtl} />
            </Pressable>
          </View>

          <CalendarGrid
            startWeekday={hijriStartWeekday}
            daysInMonth={hijriDays}
            selectedDay={selectedHijriDay}
            todayDay={hijriTodayDay}
            dayScores={hijriScores}
            onDayPress={handleHijriDayPress}
          />
        </View>
      </View>

      <View style={styles.calendarSection}>
        <ThemedText style={styles.calendarSectionLabel}>{t('calendar.englishCalendar')}</ThemedText>

        <View style={styles.calendarCard}>
          <View style={styles.monthNav}>
            <Pressable style={styles.chevronRing} onPress={() => navigateGreg(-1)} hitSlop={8}>
              <Ionicons name="chevron-back" size={16} color={Palette.white} style={flipInRtl} />
            </Pressable>

            <Pressable style={styles.monthTitleRow} onPress={() => setGregPicker(true)}>
              <ThemedText style={styles.monthTitle}>
                {gregMonthNames[gregMonth]}
              </ThemedText>
              <Ionicons name="chevron-down" size={14} color={Palette.base400} />
            </Pressable>

            <Pressable style={styles.chevronRing} onPress={() => navigateGreg(1)} hitSlop={8}>
              <Ionicons name="chevron-forward" size={16} color={Palette.white} style={flipInRtl} />
            </Pressable>
          </View>

          <CalendarGrid
            startWeekday={gregStartWeekday}
            daysInMonth={gregDaysInMonth}
            selectedDay={selectedGregDay}
            todayDay={gregTodayDay}
            dayScores={gregScores}
            onDayPress={handleGregDayPress}
          />
        </View>
      </View>

      <MonthPickerModal
        visible={hijriPicker}
        months={hijriMonthNames}
        yearLabel={`${t(`calendar.hijriMonths.${viewHijri.month}`)} — ${viewHijri.year}`}
        selectedIndex={viewHijri.month - 1}
        onSelect={i => {
          const nextStart = hijriMonthStart(viewHijri.year, i + 1);
          setViewDate(nextStart);
          setSelectedGregDay(null);
          setSelectedHijriDay(null);
        }}
        onClose={() => setHijriPicker(false)}
      />

      <MonthPickerModal
        visible={gregPicker}
        months={gregMonthNames}
        yearLabel={`${gregMonthNames[gregMonth]} — ${gregYear}`}
        selectedIndex={gregMonth}
        onSelect={i => {
          setViewDate(new Date(gregYear, i, 1));
          setSelectedGregDay(null);
          setSelectedHijriDay(null);
        }}
        onClose={() => setGregPicker(false)}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Palette.background,
  },
  content: {
    padding: Spacing.lg,
    gap: Spacing.lg,
    paddingBottom: Spacing.xl,
  },
  calendarSection: {
    gap: Spacing.sm,
  },
  calendarSectionLabel: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.xs,
    color: Palette.base500,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  calendarCard: {
    backgroundColor: Palette.background,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    gap: Spacing.md,
  },
  monthNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Palette.primaryShade1,
    borderRadius: BorderRadius.lg,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    height: 50,
  },
  chevronRing: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Palette.base600,
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  monthTitle: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.md,
    color: Palette.white,
  },
  grid: {
    gap: 4,
  },
  weekRow: {
    flexDirection: 'row',
    gap: 4,
  },
  weekLabel: {
    flex: 1,
    textAlign: 'center',
    fontFamily: Fonts.medium,
    fontSize: 10,
    color: Palette.base500,
    paddingBottom: 4,
  },
  dayCell: {
    flex: 1,
    aspectRatio: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: BorderRadius.md,
    backgroundColor: Palette.primaryShade1,
  },
  dayCellEmpty: {
    backgroundColor: Palette.background,
  },
  dayCellSelected: {
    backgroundColor: Palette.primary,
  },
  dayCellToday: {
    borderWidth: 1.5,
    borderColor: Palette.accent,
  },
  dayDot: {
    position: 'absolute',
    bottom: 5,
    width: 5,
    height: 5,
    borderRadius: 3,
  },
  dayText: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.sm,
    color: Palette.white,
  },
  dayTextSelected: {
    fontFamily: Fonts.semiBold,
    color: Palette.white,
  },
  dayTextToday: {
    color: Palette.accent,
    fontFamily: Fonts.semiBold,
  },
  pickerRoot: {
    flex: 1,
    backgroundColor: Palette.background,
  },
  pickerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Palette.primaryShade1,
  },
  pickerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  pickerTitle: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.md,
    color: Palette.white,
  },
  pickerList: {
    paddingVertical: Spacing.sm,
  },
  pickerItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: 16,
  },
  pickerItemSelected: {
    backgroundColor: Palette.primaryShade1,
  },
  pickerItemPressed: {
    opacity: 0.7,
  },
  pickerItemText: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.md,
    color: Palette.base400,
  },
  pickerItemTextSelected: {
    fontFamily: Fonts.semiBold,
    color: Palette.white,
  },
});
