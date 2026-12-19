import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import Svg, { Circle, ClipPath, Defs, Rect } from 'react-native-svg';

import { Image } from 'expo-image';

import { Ionicons } from '@expo/vector-icons';

import { CATEGORY_IMAGES } from '@/components/goal-config/category-images';
import { PressableScale } from '@/components/motion';
import { ProgressBar } from '@/components/progress-bar';
import { ThemedText } from '@/components/themed-text';
import { BorderRadius, Fonts, FontSizes, Palette, Spacing } from '@/constants/theme';
import { CHECKIN_LEVELS, type CheckinLevel, useCheckin, useSaveCheckin } from '@/hooks/use-checkin';
import { useDailySummary } from '@/hooks/use-daily-summary';
import { usePrayerTimes } from '@/hooks/use-prayer-times';
import { pickDeedForNow } from '@/lib/deed-now';
import { describeTarget } from '@/lib/goal-target';
import { flipInRtl } from '@/lib/rtl';
import type { UserDeedConfig } from '@/types/deed';

const MOON = 26;
const MINUTE_MS = 60_000;

function todayKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** A moon filled a quarter more for each step, from new (1) to full (5). */
function Moon({ level, selected }: Readonly<{ level: CheckinLevel; selected: boolean }>) {
  const r = MOON / 2 - 1;
  const lit = ((level - 1) / 4) * MOON;
  return (
    <Svg width={MOON} height={MOON}>
      <Defs>
        <ClipPath id={`lit-${level}`}>
          <Rect x={MOON - lit} y={0} width={lit} height={MOON} />
        </ClipPath>
      </Defs>
      <Circle
        cx={MOON / 2}
        cy={MOON / 2}
        r={r}
        fill={Palette.primaryShade3}
        opacity={selected ? 1 : 0.5}
        clipPath={`url(#lit-${level})`}
      />
      <Circle
        cx={MOON / 2}
        cy={MOON / 2}
        r={r}
        fill="none"
        stroke={selected ? Palette.accent : Palette.base700}
        strokeWidth={1.5}
      />
    </Svg>
  );
}

function CheckinRow({ date }: Readonly<{ date: string }>) {
  const { t } = useTranslation();
  const { data: level } = useCheckin(date);
  const save = useSaveCheckin(date);

  return (
    <View style={styles.checkin}>
      <View style={styles.flex}>
        <ThemedText style={styles.question}>{t('checkin.question')}</ThemedText>
        <ThemedText style={level ? styles.answer : styles.hint}>
          {level ? t(`checkin.level${level}` as never) : t('checkin.hint')}
        </ThemedText>
      </View>
      <View style={styles.moons} accessibilityRole="radiogroup">
        {CHECKIN_LEVELS.map((step) => (
          <PressableScale
            key={step}
            scaleTo={0.88}
            hitSlop={5}
            onPress={() => save.mutate(step)}
            accessibilityRole="radio"
            accessibilityState={{ selected: level === step }}
            accessibilityLabel={t(`checkin.level${step}` as never)}
          >
            <Moon level={step} selected={level === step} />
          </PressableScale>
        ))}
      </View>
    </View>
  );
}

export function TodayCard({
  configs,
  onLog,
  onViewAll,
}: Readonly<{
  configs: UserDeedConfig[];
  onLog: (config: UserDeedConfig) => void;
  onViewAll?: () => void;
}>) {
  const { t, i18n } = useTranslation();
  const date = todayKey();
  const { data: summary } = useDailySummary(date);
  const { prayers } = usePrayerTimes();
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), MINUTE_MS);
    return () => clearInterval(id);
  }, []);

  const byGoal = new Map((summary?.categories ?? []).map((c) => [c.category.id, c]));
  const active = configs.filter((c) => c.isConfigured);
  const isLogged = (c: UserDeedConfig) => byGoal.get(c.category_id.id)?.status != null;
  const due = summary ? active.filter((c) => byGoal.get(c.category_id.id)?.was_expected) : active;
  const logged = due.filter(isLogged);
  // Until the day's summary is in, which goals are due today is not known.
  const next = pickDeedForNow(
    summary ? due.filter((c) => !isLogged(c)) : [],
    prayers,
    nowMs,
  );
  const nextKey = next?.category_id.key;
  const nextTarget = next ? describeTarget(next.category_id.key, next.config, t, i18n.language) : null;

  return (
    <View>
      <View style={styles.sectionHeader}>
        <ThemedText style={styles.sectionLabel}>{t('dashboard.today')}</ThemedText>
        {onViewAll && (
          <Pressable style={styles.viewAllRow} onPress={onViewAll} hitSlop={8} accessibilityRole="button">
            <ThemedText style={styles.allGoalsText}>{t('dashboard.allGoals')}</ThemedText>
            <Ionicons name="chevron-forward" size={12} color={Palette.primaryShade3} style={flipInRtl} />
          </Pressable>
        )}
      </View>

      <View style={styles.card}>
        <CheckinRow date={date} />

        {next && nextKey ? (
          <>
            <View style={styles.divider} />
            <View style={styles.now}>
              <Image source={CATEGORY_IMAGES[nextKey]} style={styles.nowImage} />
              <View style={styles.flex}>
                <ThemedText style={styles.nowLabel}>{t('checkin.doThisNow')}</ThemedText>
                <ThemedText style={styles.nowName} numberOfLines={1}>
                  {t(`goals.${nextKey}`)}
                </ThemedText>
                {nextTarget ? (
                  <ThemedText style={styles.hint} numberOfLines={1}>
                    {nextTarget}
                  </ThemedText>
                ) : null}
              </View>
              <PressableScale style={styles.logButton} onPress={() => onLog(next)} accessibilityRole="button">
                <ThemedText style={styles.logLabel}>{t('goals.log')}</ThemedText>
              </PressableScale>
            </View>
          </>
        ) : null}

        {summary && due.length > 0 ? (
          <>
            <View style={styles.divider} />
            <View style={styles.summary}>
              <ThemedText style={styles.count}>
                {t('goals.countOf', { done: logged.length, total: due.length })}
              </ThemedText>
              <ThemedText style={styles.hint}>
                {logged.length === due.length ? t('checkin.allDone') : t('goals.loggedToday')}
              </ThemedText>
              <View style={styles.flex}>
                <ProgressBar
                  progress={Math.round((logged.length / due.length) * 100)}
                  height={5}
                  fillColor={Palette.primaryShade3}
                />
              </View>
            </View>
          </>
        ) : null}
        {summary && due.length === 0 ? (
          <>
            <View style={styles.divider} />
            <ThemedText style={styles.hint}>{t('dashboard.nothingDueToday')}</ThemedText>
          </>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.sm,
  },
  sectionLabel: {
    fontFamily: Fonts.medium,
    fontSize: FontSizes.xs,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    color: Palette.base400,
  },
  viewAllRow: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  allGoalsText: { fontFamily: Fonts.semiBold, fontSize: FontSizes.xs, color: Palette.primaryShade3 },
  card: {
    backgroundColor: Palette.primaryShade1,
    borderRadius: BorderRadius.lg,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm + 2,
    gap: Spacing.sm,
  },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: Palette.secondaryTint },
  checkin: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  question: { fontFamily: Fonts.semiBold, fontSize: 13, lineHeight: 18, color: Palette.white },
  answer: { fontFamily: Fonts.medium, fontSize: 11, lineHeight: 15, color: Palette.primaryShade3 },
  hint: { fontFamily: Fonts.regular, fontSize: 11, lineHeight: 15, color: Palette.base400 },
  moons: { flexDirection: 'row', gap: Spacing.sm },
  now: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm + 2 },
  nowImage: { width: 36, height: 36, borderRadius: BorderRadius.md },
  nowLabel: {
    fontFamily: Fonts.semiBold,
    fontSize: 10,
    lineHeight: 13,
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    color: Palette.primaryShade3,
  },
  nowName: { fontFamily: Fonts.semiBold, fontSize: FontSizes.sm, lineHeight: 19, color: Palette.white },
  logButton: {
    backgroundColor: Palette.primary,
    borderRadius: BorderRadius.full,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  logLabel: { fontFamily: Fonts.semiBold, fontSize: 13, color: Palette.white },
  summary: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  count: { fontFamily: Fonts.bold, fontSize: FontSizes.lg, color: Palette.white },
});
