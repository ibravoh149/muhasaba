import { useEffect, useMemo, useRef } from 'react';
import { Pressable, ScrollView, type ScrollViewInstance, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { ThemedText } from '@/components/themed-text';
import { BorderRadius, Fonts, Palette } from '@/constants/theme';

const DOW_KEYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'] as const;

const CELL_GAP = 3;
const MONTH_LABEL_WIDTH = 30;

const HEAT_LEVELS = [
  { max: 0, color: '#1E2C2C' as const },
  { max: 0.05, color: Palette.secondaryTint },
  { max: 0.25, color: Palette.base300 },
  { max: 0.5, color: Palette.primaryShade4 },
  { max: 1.0, color: Palette.primary },
] as const;

export const RANGE_HEAT_LEVELS = HEAT_LEVELS;

function scoreToColor(score: number | undefined): string {
  if (score === undefined) return HEAT_LEVELS[0].color;
  for (const level of HEAT_LEVELS) {
    if (score <= level.max) return level.color;
  }
  return Palette.primary;
}

function toDateKey(d: Date): string {
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, '0'),
    String(d.getDate()).padStart(2, '0'),
  ].join('-');
}

export function buildYearGrid(year: number, today: Date): (string | null)[][] {
  const jan1 = new Date(year, 0, 1);
  const dec31 = new Date(year, 11, 31);
  const endDate = year === today.getFullYear() ? today : dec31;

  const startSunday = new Date(jan1);
  startSunday.setDate(jan1.getDate() - jan1.getDay());

  const endSaturday = new Date(endDate);
  endSaturday.setDate(endDate.getDate() + (6 - endDate.getDay()));

  const msPerWeek = 7 * 24 * 60 * 60 * 1000;
  const numWeeks =
    Math.round((endSaturday.getTime() - startSunday.getTime()) / msPerWeek) + 1;

  return Array.from({ length: numWeeks }, (_, wi) =>
    Array.from({ length: 7 }, (_, di) => {
      const d = new Date(startSunday);
      d.setDate(startSunday.getDate() + wi * 7 + di);
      if (d > today || d.getFullYear() !== year) return null;
      return toDateKey(d);
    }),
  );
}

export function YearHeatmap({
  data,
  weeks,
  onCellPress,
}: Readonly<{
  data: Record<string, number>;
  weeks: (string | null)[][];
  onCellPress?: (date: string) => void;
}>) {
  const { i18n } = useTranslation();
  const scrollRef = useRef<ScrollViewInstance>(null);
  const today = useMemo(() => new Date(), []);
  const todayKey = useMemo(() => toDateKey(today), [today]);

  useEffect(() => {
    const timer = setTimeout(() => {
      scrollRef.current?.scrollToEnd({ animated: false });
    }, 50);
    return () => clearTimeout(timer);
  }, [weeks]);

  const dayInitials = useMemo(
    () =>
      Array.from({ length: 7 }, (_, i) =>
        new Intl.DateTimeFormat(i18n.language, { weekday: 'short' })
          .format(new Date(2024, 0, 7 + i))
          .charAt(0)
          .toUpperCase(),
      ),
    [i18n.language],
  );

  function getMonthLabel(week: (string | null)[]): string | null {
    for (const dateKey of week) {
      if (dateKey?.endsWith('-01')) {
        return new Intl.DateTimeFormat(i18n.language, { month: 'short' }).format(
          new Date(dateKey + 'T00:00:00'),
        );
      }
    }
    return null;
  }

  return (
    <View style={styles.container}>
      {/* Fixed day-of-week column headers */}
      <View style={styles.headerRow}>
        <View style={styles.monthLabelSpacer} />
        {DOW_KEYS.map((dayKey, i) => (
          <View key={dayKey} style={styles.cell}>
            <ThemedText style={styles.dowLabel}>{dayInitials[i]}</ThemedText>
          </View>
        ))}
      </View>

      {/* Scrollable week rows — auto-scrolls to most recent */}
      <ScrollView
        ref={scrollRef}
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={16}
      >
        <View style={styles.grid}>
          {weeks.map((week, wi) => {
            const monthLabel = getMonthLabel(week);
            const weekKey = week.find(d => d !== null) ?? `empty-${wi}`;
            return (
              <View key={weekKey} style={styles.weekRow}>
                <View style={styles.monthLabelCell}>
                  {monthLabel !== null && (
                    <ThemedText style={styles.monthLabelText}>{monthLabel}</ThemedText>
                  )}
                </View>
                {week.map((dateKey, di) => {
                  if (dateKey === null) {
                    return (
                      <View key={`${weekKey}-${DOW_KEYS[di]}`} style={styles.cell} />
                    );
                  }
                  const isToday = dateKey === todayKey;
                  return (
                    <Pressable
                      key={dateKey}
                      onPress={() => onCellPress?.(dateKey)}
                      disabled={!onCellPress}
                      style={[
                        styles.cell,
                        { backgroundColor: scoreToColor(data[dateKey]) },
                        isToday && styles.cellToday,
                      ]}
                    />
                  );
                })}
              </View>
            );
          })}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    gap: CELL_GAP,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: CELL_GAP,
    paddingBottom: CELL_GAP,
  },
  monthLabelSpacer: {
    width: MONTH_LABEL_WIDTH,
  },
  grid: {
    gap: CELL_GAP,
  },
  weekRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: CELL_GAP,
  },
  monthLabelCell: {
    width: MONTH_LABEL_WIDTH,
    justifyContent: 'center',
  },
  monthLabelText: {
    fontFamily: Fonts.regular,
    fontSize: 9,
    color: Palette.base400,
  },
  cell: {
    flex: 1,
    aspectRatio: 1,
    borderRadius: BorderRadius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cellToday: {
    borderWidth: 1.5,
    borderColor: Palette.accent,
  },
  dowLabel: {
    fontFamily: Fonts.regular,
    fontSize: 9,
    color: Palette.base500,
    textAlign: 'center',
  },
});
