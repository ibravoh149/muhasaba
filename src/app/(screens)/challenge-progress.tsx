import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Image } from 'expo-image';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';

import { Ionicons } from '@expo/vector-icons';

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

// ─── Types ────────────────────────────────────────────────────────────────────

type DayEntry = {
  day: number;
  pct: number;
  isToday?: boolean;
  isFuture?: boolean;
};

type WeekData = DayEntry[];

// ─── Mock data ────────────────────────────────────────────────────────────────

const PLACEHOLDER_IMAGE = require('@/assets/images/goals/salat.png');

const DAYS_SHORT = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

const MOCK_WEEKS: WeekData[] = [
  [
    { day: 1, pct: 80 }, { day: 2, pct: 60 }, { day: 3, pct: 90 },
    { day: 4, pct: 20 }, { day: 5, pct: 0, isToday: true },
    { day: 6, pct: 0, isFuture: true }, { day: 7, pct: 0, isFuture: true },
  ],
  [
    { day: 8, pct: 0, isFuture: true }, { day: 9, pct: 0, isFuture: true },
    { day: 10, pct: 0, isFuture: true }, { day: 11, pct: 0, isFuture: true },
    { day: 12, pct: 0, isFuture: true }, { day: 13, pct: 0, isFuture: true },
    { day: 14, pct: 0, isFuture: true },
  ],
  [
    { day: 15, pct: 0, isFuture: true }, { day: 16, pct: 0, isFuture: true },
    { day: 17, pct: 0, isFuture: true }, { day: 18, pct: 0, isFuture: true },
    { day: 19, pct: 0, isFuture: true }, { day: 20, pct: 0, isFuture: true },
    { day: 21, pct: 0, isFuture: true },
  ],
  [
    { day: 22, pct: 0, isFuture: true }, { day: 23, pct: 0, isFuture: true },
    { day: 24, pct: 0, isFuture: true }, { day: 25, pct: 0, isFuture: true },
    { day: 26, pct: 0, isFuture: true }, { day: 27, pct: 0, isFuture: true },
    { day: 28, pct: 0, isFuture: true },
  ],
  [
    { day: 29, pct: 0, isFuture: true }, { day: 30, pct: 0, isFuture: true },
    { day: 0, pct: 0, isFuture: true }, { day: 0, pct: 0, isFuture: true },
    { day: 0, pct: 0, isFuture: true }, { day: 0, pct: 0, isFuture: true },
    { day: 0, pct: 0, isFuture: true },
  ],
];

// ─── Helpers ──────────────────────────────────────────────────────────────────

function pctToColor(pct: number, isToday: boolean, isFuture: boolean): string {
  if (isToday) return Palette.primaryShade3;
  if (isFuture || pct === 0) return Palette.primaryShade1;
  if (pct < 5) return 'rgba(46,215,215,0.15)';
  if (pct < 25) return 'rgba(46,215,215,0.3)';
  if (pct < 50) return 'rgba(46,215,215,0.55)';
  return Palette.primaryShade3;
}

// ─── Legend ───────────────────────────────────────────────────────────────────

const LEGEND = [
  { label: '0-5%', color: 'rgba(46,215,215,0.15)' },
  { label: '5-25%', color: 'rgba(46,215,215,0.3)' },
  { label: '25-50%', color: 'rgba(46,215,215,0.55)' },
  { label: '50-100%', color: Palette.primaryShade3 },
];

// ─── Screen ───────────────────────────────────────────────────────────────────

export default function ChallengeProgressScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [weekOffset, setWeekOffset] = useState(0);

  const challengeTitle = '30-Days Fajr Consistency';
  const progressPct = 80;
  const startsLabel = '5 days ago';
  const duration = '30 days';
  const weekLabel = '27 Yaumal Jumu\'ah 1446';

  const weeks = MOCK_WEEKS;

  return (
    <>
      <Stack.Screen options={{ title: challengeTitle }} />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* ── Header image ── */}
        <Image
          source={PLACEHOLDER_IMAGE}
          style={styles.headerImage}
          contentFit="cover"
        />

        {/* ── Progress section ── */}
        <ThemedText style={styles.sectionLabel}>{t('challenges.yourProgressLabel')}</ThemedText>

        <View style={styles.progressCard}>
          <ThemedText style={styles.progressPct}>{progressPct}%</ThemedText>
          <ProgressBar progress={progressPct / 100} height={8} fillColor={Palette.primaryShade3} />
          <View style={styles.progressStats}>
            <View style={styles.progressStat}>
              <Ionicons name="calendar-outline" size={16} color={Palette.base400} />
              <View>
                <ThemedText style={styles.progressStatLabel}>{t('challenges.startsStat')}</ThemedText>
                <ThemedText style={styles.progressStatValue}>{startsLabel}</ThemedText>
              </View>
            </View>
            <View style={styles.progressStat}>
              <Ionicons name="time-outline" size={16} color={Palette.base400} />
              <View>
                <ThemedText style={styles.progressStatLabel}>{t('challenges.durationStat')}</ThemedText>
                <ThemedText style={styles.progressStatValue}>{duration}</ThemedText>
              </View>
            </View>
          </View>
        </View>

        {/* ── Week navigator ── */}
        <View style={styles.weekNav}>
          <Pressable hitSlop={12} onPress={() => setWeekOffset((n) => n - 1)}>
            <Ionicons name="chevron-back" size={20} color={Palette.base400} />
          </Pressable>
          <ThemedText style={styles.weekLabel}>{weekLabel}</ThemedText>
          <Pressable hitSlop={12} onPress={() => setWeekOffset((n) => n + 1)}>
            <Ionicons name="chevron-forward" size={20} color={Palette.base400} />
          </Pressable>
        </View>

        {/* ── Day headers ── */}
        <View style={styles.dayHeaders}>
          {DAYS_SHORT.map((d) => (
            <ThemedText key={d} style={styles.dayHeader}>{d}</ThemedText>
          ))}
        </View>

        {/* ── Calendar grid ── */}
        <View style={styles.grid}>
          {weeks.map((week, wi) => (
            <View key={`week-${wi}`} style={styles.gridRow}>
              {week.map((entry, di) => {
                const isEmpty = entry.day === 0;
                const bg = isEmpty
                  ? 'transparent'
                  : pctToColor(entry.pct, !!entry.isToday, !!entry.isFuture);
                return (
                  <View
                    key={`${wi}-${di}`}
                    style={[styles.gridCell, { backgroundColor: bg }]}
                  >
                    {!isEmpty && (
                      <ThemedText
                        style={[
                          styles.gridCellText,
                          entry.isToday && styles.gridCellTextToday,
                          entry.isFuture && styles.gridCellTextFuture,
                        ]}
                      >
                        {entry.day}
                      </ThemedText>
                    )}
                  </View>
                );
              })}
            </View>
          ))}
        </View>

        {/* ── Legend ── */}
        <View style={styles.legend}>
          {LEGEND.map((item) => (
            <View key={item.label} style={styles.legendItem}>
              <View style={[styles.legendSwatch, { backgroundColor: item.color }]} />
              <ThemedText style={styles.legendLabel}>{item.label}</ThemedText>
            </View>
          ))}
        </View>

        {/* ── CTA ── */}
        <ThemedButton label={t('challengeDetail.updateTodayBtn')} onPress={() => {}} />

        <Pressable
          style={styles.viewDetailsLink}
          onPress={() => router.push({ pathname: '/(screens)/challenge-detail', params: { id: id ?? '2' } })}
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

  // ── Week navigator ──
  weekNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  weekLabel: {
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
  gridCellTextToday: {
    color: Palette.background,
    fontFamily: Fonts.bold,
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
