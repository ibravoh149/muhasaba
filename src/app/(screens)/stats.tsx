import { useMemo, useState } from 'react';
import { Pressable, SectionList, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Stack, useRouter } from 'expo-router';

import { Ionicons } from '@expo/vector-icons';

import { scoreToColor } from '@/components/activity-heatmap';
import { DailySummarySheet } from '@/components/daily-summary-sheet';
import { ThemedText } from '@/components/themed-text';
import { BorderRadius, Fonts, FontSizes, Palette, Spacing } from '@/constants/theme';
import { useRangeActivity } from '@/hooks/use-activity';
import { useUserDeedConfigs } from '@/hooks/use-deed-configs';
import { flipInRtl } from '@/lib/rtl';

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

function toDateKey(year: number, month: number, day: number): string {
  return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function ActivityCalendarGrid({
  year,
  month,
  data,
  onDayPress,
}: Readonly<{
  year: number;
  month: number;
  data: Record<string, number>;
  onDayPress: (date: string) => void;
}>) {
  const { i18n } = useTranslation();
  const today = useMemo(() => new Date(), []);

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

  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const startWeekday = new Date(year, month, 1).getDay();
  const weeks = useMemo(
    () => chunk(buildCells(startWeekday, daysInMonth), 7),
    [startWeekday, daysInMonth],
  );

  const todayStart = useMemo(
    () => new Date(today.getFullYear(), today.getMonth(), today.getDate()),
    [today],
  );

  return (
    <View style={gridStyles.grid}>
      <View style={gridStyles.weekRow}>
        {dayLabels.map((d) => (
          <ThemedText key={d} style={gridStyles.weekLabel}>{d}</ThemedText>
        ))}
      </View>
      {weeks.map((week, wi) => (
        <View key={wi} style={gridStyles.weekRow}>
          {week.map((day, di) => {
            if (!day) {
              return <View key={di} style={[gridStyles.dayCell, gridStyles.dayCellEmpty]} />;
            }
            const cellDate = new Date(year, month, day);
            const future = cellDate > todayStart;
            const isToday =
              today.getFullYear() === year &&
              today.getMonth() === month &&
              today.getDate() === day;
            const dateKey = toDateKey(year, month, day);
            const score = data[dateKey];

            return (
              <Pressable
                key={di}
                style={[
                  gridStyles.dayCell,
                  { backgroundColor: scoreToColor(future ? 0 : score ?? 0) },
                  isToday && gridStyles.dayCellToday,
                ]}
                onPress={() => !future && onDayPress(dateKey)}
                disabled={future}
              >
                <ThemedText
                  style={[
                    gridStyles.dayText,
                    (future || !score) && gridStyles.dayTextQuiet,
                    !future && (score ?? 0) > 0.75 && gridStyles.dayTextOnBright,
                    isToday && !score && gridStyles.dayTextToday,
                  ]}
                >
                  {day}
                </ThemedText>
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const gridStyles = StyleSheet.create({
  grid: { gap: 4 },
  weekRow: { flexDirection: 'row', gap: 4 },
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
  dayCellEmpty: { backgroundColor: Palette.background },
  dayCellToday: { borderWidth: 1.5, borderColor: Palette.accent },
  dayText: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.sm,
    color: Palette.white,
  },
  dayTextQuiet: { color: Palette.base500 },
  dayTextOnBright: { fontFamily: Fonts.semiBold, color: Palette.background },
  dayTextToday: {
    fontFamily: Fonts.semiBold,
    color: Palette.accent,
  },
});

type MonthItem = { year: number; month: number; name: string; daysLogged: number };

function daysLoggedIn(data: Record<string, number>, year: number, month: number): number {
  const prefix = `${year}-${String(month + 1).padStart(2, '0')}-`;
  return Object.keys(data).filter((key) => key.startsWith(prefix) && data[key] > 0).length;
}

export default function StatsScreen() {
  const { t, i18n } = useTranslation();
  const [summaryDate, setSummaryDate] = useState<string | null>(null);
  const currentYear = useMemo(() => new Date().getFullYear(), []);
  const [year, setYear] = useState(currentYear);

  const startDate = `${year}-01-01`;
  const endDate = useMemo(() => {
    if (year < currentYear) return `${year}-12-31`;
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }, [year, currentYear]);

  const { data } = useRangeActivity(startDate, endDate);
  const { data: configs = [] } = useUserDeedConfigs();
  const router = useRouter();

  // Newest month first, and no months that have not started yet.
  const months: MonthItem[] = useMemo(() => {
    const last = year < currentYear ? 11 : new Date().getMonth();
    const name = new Intl.DateTimeFormat(i18n.language, { month: 'long' });
    return Array.from({ length: last + 1 }, (_, i) => last - i).map((month) => ({
      year,
      month,
      name: name.format(new Date(year, month, 1)),
      daysLogged: daysLoggedIn(data, year, month),
    }));
  }, [year, currentYear, i18n.language, data]);

  const yearTotal = months.reduce((sum, m) => sum + m.daysLogged, 0);
  const sections = useMemo(() => months.map((month) => ({ month, data: [month] })), [months]);

  return (
    <SafeAreaView style={styles.root} edges={['bottom']}>
      <Stack.Screen options={{ title: t('stats.title') }} />

      <View style={styles.yearSelector}>
        <Pressable style={styles.chevronBtn} onPress={() => setYear((y) => y - 1)} hitSlop={8}>
          <Ionicons name="chevron-back" size={20} color={Palette.white} style={flipInRtl} />
        </Pressable>
        <ThemedText style={styles.yearText}>{year}</ThemedText>
        <Pressable
          style={styles.chevronBtn}
          onPress={() => setYear((y) => y + 1)}
          hitSlop={8}
          disabled={year >= currentYear}
        >
          <Ionicons
            name="chevron-forward"
            size={20}
            color={year >= currentYear ? Palette.base600 : Palette.white}
          />
        </Pressable>
      </View>

      <ThemedText style={styles.yearTotal}>{t('stats.daysLogged', { count: yearTotal })}</ThemedText>

      <SectionList
        sections={sections}
        keyExtractor={(item) => `${item.year}-${item.month}`}
        stickySectionHeadersEnabled
        showsVerticalScrollIndicator={false}
        renderSectionHeader={({ section: { month } }) => (
          <View style={styles.monthHeader}>
            <ThemedText style={styles.monthLabel}>{month.name}</ThemedText>
            <ThemedText style={styles.monthCount}>
              {month.daysLogged > 0 ? t('stats.daysLogged', { count: month.daysLogged }) : t('stats.noActivity')}
            </ThemedText>
          </View>
        )}
        renderItem={({ item }) =>
          item.daysLogged > 0 ? (
            <View style={styles.month}>
              <ActivityCalendarGrid year={item.year} month={item.month} data={data} onDayPress={setSummaryDate} />
            </View>
          ) : null
        }
        contentContainerStyle={styles.listContent}
      />

      <DailySummarySheet
        visible={!!summaryDate}
        date={summaryDate}
        onClose={() => setSummaryDate(null)}
        onGoalPress={(categoryId) => {
          const config = configs.find((c) => c.category_id.id === categoryId);
          if (!config) return;
          setSummaryDate(null);
          router.push(`/(screens)/goal/${config.id}`);
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Palette.background,
  },
  yearSelector: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.lg,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    backgroundColor: Palette.primaryShade1,
    borderRadius: BorderRadius.lg,
    marginHorizontal: Spacing.lg,
    marginTop: Spacing.md,
    marginBottom: Spacing.sm,
    height: 50,
  },
  chevronBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Palette.base600,
    alignItems: 'center',
    justifyContent: 'center',
  },
  yearText: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.md,
    color: Palette.white,
    minWidth: 56,
    textAlign: 'center',
  },
  yearTotal: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.sm,
    color: Palette.base400,
    textAlign: 'center',
    paddingBottom: Spacing.sm,
  },
  month: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.sm,
  },
  monthHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.sm,
    backgroundColor: Palette.background,
  },
  monthLabel: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.md,
    color: Palette.white,
  },
  monthCount: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.xs,
    color: Palette.base400,
  },
  listContent: {
    paddingBottom: Spacing.xl,
  },
});
