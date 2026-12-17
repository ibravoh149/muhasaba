import { useMemo } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Image } from 'expo-image';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';

import { Ionicons } from '@expo/vector-icons';
import { format } from 'date-fns';

import { ChallengeNotFound } from '@/components/challenge-not-found';
import { ProgressBar } from '@/components/progress-bar';
import { ThemedButton } from '@/components/themed-button';
import { ThemedText } from '@/components/themed-text';
import {
  BorderRadius,
  Fonts,
  FontSizes,
  Palette,
  Spacing,
} from '@/constants/theme';
import { useOpenChallengeLog } from '@/hooks/use-challenge-log';
import { useChallenge, useProgressCalendar } from '@/hooks/use-challenges';
import { useUserDeedConfigs } from '@/hooks/use-deed-configs';
import { isNotFoundError } from '@/lib/api-error';
import {
  challengeImage,
  dateOnly,
  durationDays,
  formatShortDate,
} from '@/lib/challenge-display';
import type { ChallengeSchedule, ProgressCalendarDay } from '@/types/challenge';

// ─── Calendar cells ───────────────────────────────────────────────────────────

type CellKind = 'done' | 'partial' | 'late' | 'missed' | 'today' | 'upcoming' | 'off';

type Cell = { date: Date; kind: CellKind } | null;

const CELL_COLORS: Record<CellKind, string> = {
  done: Palette.primaryShade3,
  partial: 'rgba(46,215,215,0.3)',
  late: 'rgba(245,158,11,0.4)',
  missed: 'rgba(239,68,68,0.35)',
  today: 'transparent',
  upcoming: Palette.primaryShade1,
  off: 'transparent',
};

const LEGEND: { kind: CellKind; labelKey: string }[] = [
  { kind: 'done', labelKey: 'challengeProgress.legendDone' },
  { kind: 'partial', labelKey: 'challengeProgress.legendPartial' },
  { kind: 'late', labelKey: 'challengeProgress.legendLate' },
  { kind: 'missed', labelKey: 'challengeProgress.legendMissed' },
  { kind: 'upcoming', labelKey: 'challengeProgress.legendUpcoming' },
];

const WEEKDAY_KEYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'] as const;

function isScheduledDay(date: Date, schedule: ChallengeSchedule | undefined) {
  if (!schedule || schedule.frequency === 'daily') return true;
  return schedule.target_days.includes(WEEKDAY_KEYS[date.getDay()]);
}

function cellKind(day: ProgressCalendarDay | undefined, date: Date, todayKey: string, schedule?: ChallengeSchedule): CellKind {
  const key = format(date, 'yyyy-MM-dd');
  if (key > todayKey) return isScheduledDay(date, schedule) ? 'upcoming' : 'off';
  if (!day || !day.scheduled) return 'off';
  if (day.counts) return 'done';
  if (day.late) return 'late';
  if (day.status === 'pending') return 'today';
  if (day.score != null && day.score > 0) return 'partial';
  return 'missed';
}

// Sunday-first weeks covering the whole challenge, padded with empty cells.
function buildWeeks(startIso: string, endIso: string, days: ProgressCalendarDay[], schedule?: ChallengeSchedule) {
  const byDate = new Map(days.map((d) => [d.date, d]));
  const todayKey = format(new Date(), 'yyyy-MM-dd');
  const start = dateOnly(startIso);
  const total = durationDays(startIso, endIso);
  const cells: Cell[] = Array.from({ length: start.getDay() }, () => null);
  for (let i = 0; i < total; i++) {
    const date = new Date(start);
    date.setDate(start.getDate() + i);
    cells.push({ date, kind: cellKind(byDate.get(format(date, 'yyyy-MM-dd')), date, todayKey, schedule) });
  }
  while (cells.length % 7) cells.push(null);
  const weeks: Cell[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

// ─── Screen ───────────────────────────────────────────────────────────────────

export default function ChallengeProgressScreen() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: challenge, error: challengeError } = useChallenge(id);
  const { data: calendar, isPending } = useProgressCalendar(id);
  const { data: configs = [] } = useUserDeedConfigs();
  const openLog = useOpenChallengeLog();

  const weekdayLabels = useMemo(
    () =>
      // 7 Jan 2024 was a Sunday.
      WEEKDAY_KEYS.map((_, i) =>
        new Intl.DateTimeFormat(lang, { weekday: 'short' }).format(new Date(2024, 0, 7 + i)),
      ),
    [lang],
  );

  if (isNotFoundError(challengeError)) {
    return (
      <>
        <Stack.Screen options={{ title: '' }} />
        <ChallengeNotFound title={t('challengeGone.title')} body={t('challengeGone.body')} />
      </>
    );
  }

  if (!challenge || isPending || !calendar) {
    return (
      <>
        <Stack.Screen options={{ title: challenge?.title ?? '' }} />
        <View style={styles.centered}>
          <ActivityIndicator color={Palette.primary} />
        </View>
      </>
    );
  }

  const category = challenge.deed_category_id;
  const weeks = buildWeeks(challenge.start_date, challenge.end_date, calendar.days, challenge.schedule);
  const progressPct = calendar.days_scheduled ? Math.round((calendar.days_hit / calendar.days_scheduled) * 100) : 0;
  const todayEntry = calendar.days.find((d) => d.status === 'pending');
  const config = configs.find((c) => c.category_id.id === category?.id);
  const canUpdateToday = calendar.state === 'active' && !!todayEntry && !!config;

  return (
    <>
      <Stack.Screen options={{ title: challenge.title }} />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* ── Header image ── */}
        <Image source={challengeImage(category?.key)} style={styles.headerImage} contentFit="cover" contentPosition="top" />

        {/* ── Progress section ── */}
        <ThemedText style={styles.sectionLabel}>{t('challenges.yourProgressLabel')}</ThemedText>

        <View style={styles.progressCard}>
          <ThemedText style={styles.progressPct}>{progressPct}%</ThemedText>
          <ProgressBar progress={progressPct} height={8} fillColor={Palette.primaryShade3} />
          <ThemedText style={styles.progressSummary}>
            {t('challenges.daysCompletedLabel', { completed: calendar.days_hit, total: calendar.days_scheduled })}
            {' · '}
            {calendar.state === 'completed'
              ? t('challengeProgress.completed')
              : t('challengeDetail.neededToComplete', { count: calendar.days_required })}
          </ThemedText>
          <View style={styles.progressStats}>
            <View style={styles.progressStat}>
              <Ionicons name="calendar-outline" size={16} color={Palette.base400} />
              <View>
                <ThemedText style={styles.progressStatLabel}>{t('challenges.startsStat')}</ThemedText>
                <ThemedText style={styles.progressStatValue}>{formatShortDate(challenge.start_date, lang)}</ThemedText>
              </View>
            </View>
            <View style={styles.progressStat}>
              <Ionicons name="time-outline" size={16} color={Palette.base400} />
              <View>
                <ThemedText style={styles.progressStatLabel}>{t('challenges.durationStat')}</ThemedText>
                <ThemedText style={styles.progressStatValue}>
                  {t('challenges.durationDays', { count: durationDays(challenge.start_date, challenge.end_date) })}
                </ThemedText>
              </View>
            </View>
          </View>
        </View>

        {/* ── Day headers ── */}
        <View style={styles.dayHeaders}>
          {weekdayLabels.map((d) => (
            <ThemedText key={d} style={styles.dayHeader}>{d}</ThemedText>
          ))}
        </View>

        {/* ── Calendar grid ── */}
        <View style={styles.grid}>
          {weeks.map((week) => (
            <View key={week.find(Boolean)?.date.toISOString()} style={styles.gridRow}>
              {week.map((cell, di) => (
                <View
                  key={cell ? cell.date.toISOString() : `pad-${di}`}
                  style={[
                    styles.gridCell,
                    cell && { backgroundColor: CELL_COLORS[cell.kind] },
                    cell?.kind === 'today' && styles.gridCellToday,
                    cell?.kind === 'upcoming' && styles.gridCellUpcoming,
                  ]}
                >
                  {cell ? (
                    <ThemedText
                      style={[
                        styles.gridCellText,
                        cell.kind === 'done' && styles.gridCellTextDone,
                        (cell.kind === 'off' || cell.kind === 'upcoming') && styles.gridCellTextFuture,
                      ]}
                    >
                      {cell.date.getDate()}
                    </ThemedText>
                  ) : null}
                </View>
              ))}
            </View>
          ))}
        </View>

        {/* ── Legend ── */}
        <View style={styles.legend}>
          {LEGEND.map((item) => (
            <View key={item.kind} style={styles.legendItem}>
              <View
                style={[
                  styles.legendSwatch,
                  { backgroundColor: CELL_COLORS[item.kind] },
                  item.kind === 'upcoming' && styles.gridCellUpcoming,
                ]}
              />
              <ThemedText style={styles.legendLabel}>{t(item.labelKey)}</ThemedText>
            </View>
          ))}
        </View>

        {/* ── CTA ── */}
        {canUpdateToday ? (
          <ThemedButton
            label={t('challengeDetail.updateTodayBtn')}
            onPress={() => openLog(category)}
          />
        ) : null}

        <Pressable
          style={styles.viewDetailsLink}
          onPress={() => router.push({ pathname: '/(screens)/challenge-detail', params: { id: challenge.id } })}
          hitSlop={8}
        >
          <ThemedText style={styles.viewDetailsText}>{t('challengeDetail.viewChallengeDetailsLink')}</ThemedText>
        </Pressable>

        <View style={styles.bottomSpacer} />
      </ScrollView>
    </>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  progressSummary: {
    fontFamily: Fonts.medium,
    fontSize: FontSizes.sm,
    color: Palette.base300,
    textAlign: 'center',
  },
  gridCellUpcoming: {
    borderWidth: 1,
    borderColor: Palette.base700,
  },
  gridCellToday: {
    borderWidth: 1.5,
    borderColor: Palette.primaryShade3,
  },
  gridCellTextDone: {
    color: Palette.background,
    fontFamily: Fonts.bold,
  },
  content: {
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
  },

  headerImage: {
    width: '100%',
    height: 180,
    borderRadius: BorderRadius.lg,
  },

  sectionLabel: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.sm,
    color: Palette.white,
  },

  // ── Progress card ──
  progressCard: {
    backgroundColor: Palette.primaryShade1,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    gap: Spacing.md,
  },
  progressPct: {
    fontFamily: Fonts.bold,
    fontSize: FontSizes.xxl,
    lineHeight: FontSizes.xxl * 1.3,
    color: Palette.white,
    textAlign: 'center',
  },
  progressStats: {
    flexDirection: 'row',
    gap: Spacing.xl,
  },
  progressStat: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  progressStatLabel: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.xxs,
    color: Palette.base400,
  },
  progressStatValue: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.sm,
    color: Palette.white,
  },


  // ── Calendar ──
  dayHeaders: {
    flexDirection: 'row',
  },
  dayHeader: {
    flex: 1,
    textAlign: 'center',
    fontFamily: Fonts.medium,
    fontSize: FontSizes.xxs,
    color: Palette.base400,
  },
  grid: {
    gap: Spacing.xs,
  },
  gridRow: {
    flexDirection: 'row',
    gap: Spacing.xs,
  },
  gridCell: {
    flex: 1,
    aspectRatio: 1,
    borderRadius: BorderRadius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gridCellText: {
    fontFamily: Fonts.medium,
    fontSize: FontSizes.xs,
    color: Palette.white,
  },
  gridCellTextFuture: {
    color: Palette.base600,
  },

  // ── Legend ──
  legend: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: Spacing.md,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  legendSwatch: {
    width: 16,
    height: 16,
    borderRadius: BorderRadius.sm,
  },
  legendLabel: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.xxs,
    color: Palette.base400,
  },

  // ── View details link ──
  viewDetailsLink: {
    alignItems: 'center',
    paddingVertical: Spacing.xs,
  },
  viewDetailsText: {
    fontFamily: Fonts.medium,
    fontSize: FontSizes.sm,
    color: Palette.warm,
  },

  bottomSpacer: { height: Spacing.lg },
});
