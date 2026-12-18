import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Ionicons } from '@expo/vector-icons';

import { BottomSheet } from '@/components/bottom-sheet';
import { ThemedText } from '@/components/themed-text';
import { Fonts, FontSizes, Palette, Spacing } from '@/constants/theme';
import type { CalendarType } from '@/hooks/use-calendar-preference';
import {
  hijriDaysInMonth,
  hijriMonthStart,
  toHijri,
} from '@/lib/hijri';
import { flipInRtl } from '@/lib/rtl';

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function isSameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

type Cell = { date: Date; label: number } | null;

const GRID_SIZE = 42; // 6 rows × 7 cols — fixed so the sheet never jumps

function padGrid(cells: Cell[]): Cell[] {
  while (cells.length < GRID_SIZE) cells.push(null);
  return cells;
}

function buildGregorianGrid(year: number, month: number): Cell[] {
  const offset = new Date(year, month, 1).getDay();
  const total = new Date(year, month + 1, 0).getDate();
  const cells: Cell[] = new Array(offset).fill(null) as Cell[];
  for (let d = 1; d <= total; d++) {
    cells.push({ date: new Date(year, month, d), label: d });
  }
  return padGrid(cells);
}

function buildHijriGrid(hijriYear: number, hijriMonth: number): Cell[] {
  const start = hijriMonthStart(hijriYear, hijriMonth);
  const total = hijriDaysInMonth(hijriYear, hijriMonth);
  const offset = start.getDay();
  const cells: Cell[] = new Array(offset).fill(null) as Cell[];
  for (let d = 0; d < total; d++) {
    const date = new Date(start);
    date.setDate(start.getDate() + d);
    cells.push({ date, label: d + 1 });
  }
  return padGrid(cells);
}

function initView(selectedDate: Date, calendarType: CalendarType) {
  if (calendarType === 'hijri') {
    const h = toHijri(selectedDate);
    return { year: h.year, month: h.month };
  }
  return { year: selectedDate.getFullYear(), month: selectedDate.getMonth() };
}

export function DatePickerSheet({
  visible,
  onClose,
  selectedDate,
  onSelect,
  calendarType,
  minDate,
  maxDate,
}: Readonly<{
  visible: boolean;
  onClose: () => void;
  selectedDate: Date;
  onSelect: (date: Date) => void;
  calendarType: CalendarType;
  minDate?: Date;
  maxDate?: Date;
}>) {
  const { i18n } = useTranslation();
  const today = useMemo(() => startOfDay(new Date()), []);
  // When minDate is set (future-date mode) and no maxDate is given, don't cap at today.
  // When neither prop is passed, cap at today (existing questionnaire behavior).
  const effectiveMax = useMemo(() => {
    if (maxDate) return startOfDay(maxDate);
    if (minDate) return new Date(9999, 11, 31);
    return today;
  }, [maxDate, minDate, today]);
  const effectiveMin = useMemo(() => (minDate ? startOfDay(minDate) : null), [minDate]);
  const [view, setView] = useState(() => initView(selectedDate, calendarType));
  const [prevVisible, setPrevVisible] = useState(false);

  if (visible !== prevVisible) {
    setPrevVisible(visible);
    if (visible) setView(initView(selectedDate, calendarType));
  }

  const isGregorian = calendarType === 'gregorian';

  const cells = useMemo(
    () =>
      isGregorian
        ? buildGregorianGrid(view.year, view.month)
        : buildHijriGrid(view.year, view.month),
    [isGregorian, view.year, view.month],
  );

  const monthLabel = isGregorian
    ? new Intl.DateTimeFormat(i18n.language, { month: 'long', year: 'numeric' }).format(
        new Date(view.year, view.month, 1),
      )
    : new Intl.DateTimeFormat(i18n.language, { month: 'long', year: 'numeric', calendar: 'islamic-umalqura' } as Intl.DateTimeFormatOptions).format(
        hijriMonthStart(view.year, view.month),
      );

  const dayAbbrevs = useMemo(
    () =>
      Array.from({ length: 7 }, (_, i) =>
        new Intl.DateTimeFormat(i18n.language, { weekday: 'short' })
          .format(new Date(2024, 0, 7 + i))
          .slice(0, 2),
      ),
    [i18n.language],
  );

  const canGoNext = useMemo(() => {
    if (isGregorian) {
      const nm = view.month === 11 ? 0 : view.month + 1;
      const ny = view.month === 11 ? view.year + 1 : view.year;
      return startOfDay(new Date(ny, nm, 1)) <= effectiveMax;
    }
    const nm = view.month === 12 ? 1 : view.month + 1;
    const ny = view.month === 12 ? view.year + 1 : view.year;
    return startOfDay(hijriMonthStart(ny, nm)) <= effectiveMax;
  }, [isGregorian, view.year, view.month, effectiveMax]);

  const canGoPrev = useMemo(() => {
    if (!effectiveMin) return true;
    if (isGregorian) {
      return view.year > effectiveMin.getFullYear() ||
        (view.year === effectiveMin.getFullYear() && view.month > effectiveMin.getMonth());
    }
    const hMin = toHijri(effectiveMin);
    return view.year > hMin.year || (view.year === hMin.year && view.month > hMin.month);
  }, [isGregorian, view.year, view.month, effectiveMin]);

  function prevMonth() {
    if (!canGoPrev) return;
    setView((v) => {
      if (isGregorian) {
        return v.month === 0 ? { year: v.year - 1, month: 11 } : { ...v, month: v.month - 1 };
      }
      return v.month === 1 ? { year: v.year - 1, month: 12 } : { ...v, month: v.month - 1 };
    });
  }

  function nextMonth() {
    if (!canGoNext) return;
    setView((v) => {
      if (isGregorian) {
        return v.month === 11 ? { year: v.year + 1, month: 0 } : { ...v, month: v.month + 1 };
      }
      return v.month === 12 ? { year: v.year + 1, month: 1 } : { ...v, month: v.month + 1 };
    });
  }

  function handleCellPress(cell: NonNullable<Cell>) {
    const d = startOfDay(cell.date);
    if (d > effectiveMax) return;
    if (effectiveMin && d < effectiveMin) return;
    onSelect(d);
    onClose();
  }

  return (
    <BottomSheet visible={visible} onClose={onClose}>
      <View style={styles.content}>
        <View style={styles.monthNav}>
          <Pressable onPress={prevMonth} hitSlop={12} disabled={!canGoPrev}>
            <Ionicons name="chevron-back" size={20} color={canGoPrev ? Palette.white : Palette.base600} style={flipInRtl} />
          </Pressable>
          <ThemedText style={styles.monthLabel}>{monthLabel}</ThemedText>
          <Pressable onPress={nextMonth} hitSlop={12} disabled={!canGoNext}>
            <Ionicons
              name="chevron-forward"
              size={20}
              color={canGoNext ? Palette.white : Palette.base600}
              style={flipInRtl}
            />
          </Pressable>
        </View>

        <View style={styles.dayHeader}>
          {dayAbbrevs.map((d, i) => (
             
            <ThemedText key={i} style={styles.dayAbbrev}>{d}</ThemedText>
          ))}
        </View>

        <View style={styles.grid}>
          {cells.map((cell, i) => {
            if (!cell) {
               
              return <View key={`e${i}`} style={styles.cell} />;
            }
            const d = startOfDay(cell.date);
            const isDisabled = d > effectiveMax || (effectiveMin !== null && d < effectiveMin);
            const isToday = isSameDay(d, today);
            const isSelected = isSameDay(cell.date, selectedDate);
            return (
              <Pressable

                key={i}
                style={styles.cell}
                onPress={() => handleCellPress(cell)}
                disabled={isDisabled}
              >
                <View
                  style={[
                    styles.cellHighlight,
                    isSelected && styles.cellHighlightSelected,
                    isToday && !isSelected && styles.cellHighlightToday,
                  ]}
                >
                  <ThemedText
                    style={[
                      styles.cellText,
                      isSelected && styles.cellTextSelected,
                      isDisabled && styles.cellTextFuture,
                      isToday && !isSelected && styles.cellTextToday,
                    ]}
                  >
                    {cell.label}
                  </ThemedText>
                </View>
              </Pressable>
            );
          })}
        </View>
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: Spacing.lg,
    gap: Spacing.sm,
  },
  monthNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: Spacing.xs,
  },
  monthLabel: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.md,
    color: Palette.white,
  },
  dayHeader: {
    flexDirection: 'row',
    marginBottom: 4,
  },
  dayAbbrev: {
    width: '14.28%',
    textAlign: 'center',
    fontFamily: Fonts.medium,
    fontSize: FontSizes.xs,
    color: Palette.base400,
    paddingVertical: 4,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingBottom: Spacing.sm,
  },
  cell: {
    width: '14.28%',
    aspectRatio: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cellHighlight: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cellHighlightSelected: {
    backgroundColor: Palette.accent,
  },
  cellHighlightToday: {
    borderWidth: 1.5,
    borderColor: Palette.accent,
  },
  cellText: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.sm,
    color: Palette.white,
  },
  cellTextSelected: {
    fontFamily: Fonts.bold,
    color: Palette.background,
  },
  cellTextToday: {
    color: Palette.accent,
  },
  cellTextFuture: {
    color: Palette.base600,
  },
});
