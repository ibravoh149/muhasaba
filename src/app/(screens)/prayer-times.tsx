import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Stack, useRouter } from 'expo-router';

import { Ionicons } from '@expo/vector-icons';

import { BottomSheet } from '@/components/bottom-sheet';
import { LocationSheet } from '@/components/location-sheet';
import { Appear, Skeleton } from '@/components/motion';
import { ProgressBar } from '@/components/progress-bar';
import { ThemedText } from '@/components/themed-text';
import { BorderRadius, Fonts, FontSizes, Palette, Spacing } from '@/constants/theme';
import { useAdhanSettings } from '@/hooks/use-adhan-settings';
import {
  CALCULATION_METHODS,
  type CalculationMethodKey,
  type MadhabKey,
  useCalculationMethod,
} from '@/hooks/use-calculation-method';
import { formatCountdown, type PrayerKey, usePrayerTimes } from '@/hooks/use-prayer-times';
import { toHijri } from '@/lib/hijri';
import { flipInRtl } from '@/lib/rtl';

function useCountdownLabel() {
  const { t } = useTranslation();
  return (targetMs: number, nowMs: number) => {
    const result = formatCountdown(targetMs, nowMs);
    if (result === 'passed') return t('prayerTimes.passed');
    if (result.unit === 'mins') return t('prayerTimes.inMins', { count: result.count });
    if (result.unit === 'hrs')
      return result.mins > 0
        ? t('prayerTimes.inHrsMins', { hrs: result.hrs, mins: result.mins })
        : t('prayerTimes.inHrs', { count: result.hrs });
    return t('prayerTimes.inDays', { count: result.count });
  };
}

function MethodPickerSheet({
  visible,
  current,
  onSelect,
  madhab,
  onSelectMadhab,
  onClose,
}: Readonly<{
  visible: boolean;
  current: CalculationMethodKey;
  onSelect: (key: CalculationMethodKey) => void;
  madhab: MadhabKey;
  onSelectMadhab: (madhab: MadhabKey) => void;
  onClose: () => void;
}>) {
  const { t } = useTranslation();
  const madhabs: [MadhabKey, string][] = [
    ['standard', t('prayerTimes.asrStandard')],
    ['hanafi', t('prayerTimes.asrHanafi')],
  ];

  return (
    <BottomSheet visible={visible} onClose={onClose} maxHeight="70%">
      <View style={styles.sheetContent}>
        <ThemedText style={styles.sheetTitle}>{t('prayerTimes.calculationMethod')}</ThemedText>
        <ScrollView showsVerticalScrollIndicator={false}>
          <ThemedText style={styles.sheetSection}>{t('prayerTimes.asrTime')}</ThemedText>
          {madhabs.map(([key, name]) => {
            const isActive = key === madhab;
            return (
              <Pressable
                key={key}
                style={[styles.sheetRow, isActive && styles.sheetRowActive]}
                onPress={() => onSelectMadhab(key)}
              >
                <ThemedText style={[styles.sheetRowLabel, isActive && styles.sheetRowLabelActive]}>
                  {name}
                </ThemedText>
                {isActive && <Ionicons name="checkmark" size={18} color={Palette.primary} />}
              </Pressable>
            );
          })}
          <ThemedText style={styles.sheetSection}>{t('prayerTimes.method')}</ThemedText>
          {(Object.keys(CALCULATION_METHODS) as CalculationMethodKey[]).map((key) => {
            const isActive = key === current;
            return (
              <Pressable
                key={key}
                style={[styles.sheetRow, isActive && styles.sheetRowActive]}
                onPress={() => { onSelect(key); onClose(); }}
              >
                <ThemedText style={[styles.sheetRowLabel, isActive && styles.sheetRowLabelActive]}>
                  {t(`prayerTimes.methods.${key}`)}
                </ThemedText>
                {isActive && <Ionicons name="checkmark" size={18} color={Palette.primary} />}
              </Pressable>
            );
          })}
        </ScrollView>
      </View>
    </BottomSheet>
  );
}

export default function PrayerTimesScreen() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const { methodKey, setMethodKey, madhab, setMadhab } = useCalculationMethod();
  const { prayers, currentIndex, next: nextPrayer, isLoading, hasLocation } = usePrayerTimes(methodKey);
  const { isEnabled, togglePrayer, reschedule } = useAdhanSettings();
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [methodPickerVisible, setMethodPickerVisible] = useState(false);
  const [locationSheetVisible, setLocationSheetVisible] = useState(false);

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);

  const now = new Date(nowMs);
  const hijri = toHijri(now);

  const countdownLabel = useCountdownLabel();
  const gregorianDate = new Intl.DateTimeFormat(i18n.language, { weekday: 'long', day: 'numeric', month: 'long' }).format(now);

  const currentPrayer = currentIndex === null ? null : prayers[currentIndex];

  const PRAYER_NAMES: Record<PrayerKey, string> = {
    fajr: t('prayerTimes.fajr'),
    dhuhr: t('prayerTimes.dhuhr'),
    asr: t('prayerTimes.asr'),
    maghrib: t('prayerTimes.maghrib'),
    isha: t('prayerTimes.isha'),
  };

  function renderPrayerContent() {
    if (isLoading) {
      return (
        <View style={styles.skeletons}>
          <Skeleton height={128} radius={BorderRadius.lg} />
          <Skeleton height={48} />
          <Skeleton height={48} />
          <Skeleton height={48} />
        </View>
      );
    }

    if (!hasLocation) {
      return (
        <View style={styles.centered}>
          <ThemedText style={styles.noLocationText}>{t('dashboard.setLocationForPrayers')}</ThemedText>
          <Pressable style={styles.setLocationButton} onPress={() => setLocationSheetVisible(true)}>
            <ThemedText style={styles.setLocationLabel}>{t('location.setLocation')}</ThemedText>
          </Pressable>
        </View>
      );
    }

    const progress = currentPrayer && nextPrayer
      ? Math.min(1, (nowMs - currentPrayer.timeMs) / (nextPrayer.timeMs - currentPrayer.timeMs))
      : null;

    return (
      <>
        <Appear style={styles.nextCard}>
          <ThemedText style={styles.muted}>{t('dashboard.nextPrayer')}</ThemedText>
          <View style={styles.nextRow}>
            <ThemedText style={styles.nextName}>{nextPrayer ? PRAYER_NAMES[nextPrayer.key] : '—'}</ThemedText>
            <ThemedText style={styles.nextTime}>{nextPrayer?.displayTime ?? ''}</ThemedText>
          </View>
          {nextPrayer ? (
            <ThemedText style={styles.nextCountdown}>{countdownLabel(nextPrayer.timeMs, nowMs)}</ThemedText>
          ) : null}
          {progress !== null && currentPrayer && nextPrayer ? (
            <View style={styles.nextProgress}>
              <ProgressBar progress={Math.round(progress * 100)} height={5} fillColor={Palette.primaryShade3} />
              <View style={styles.nextCaptions}>
                <ThemedText style={styles.muted}>
                  {PRAYER_NAMES[currentPrayer.key]} {currentPrayer.displayTime}
                </ThemedText>
                <ThemedText style={styles.muted}>
                  {PRAYER_NAMES[nextPrayer.key]} {nextPrayer.displayTime}
                </ThemedText>
              </View>
            </View>
          ) : null}
        </Appear>

        <Appear index={1} style={styles.list}>
          <ThemedText style={styles.sectionLabel}>{t('calendar.today')}</ThemedText>
          {prayers.map((prayer, index) => {
            const isNext = prayer.key === nextPrayer?.key && prayer.timeMs === nextPrayer?.timeMs;
            const isPassed = prayer.timeMs <= nowMs;
            const adhanOn = isEnabled(prayer.key);
            return (
              <View key={prayer.key} style={[styles.prayerRow, index > 0 && styles.prayerRowBorder]}>
                <View style={styles.prayerNameCol}>
                  <ThemedText style={[styles.prayerName, isPassed && styles.passed, isNext && styles.prayerNameNext]}>
                    {PRAYER_NAMES[prayer.key]}
                  </ThemedText>
                  {isNext ? (
                    <View style={styles.nextBadge}>
                      <ThemedText style={styles.nextBadgeText}>{t('prayerTimes.nextBadge')}</ThemedText>
                    </View>
                  ) : null}
                </View>
                <ThemedText style={[styles.prayerTime, isPassed && styles.passed]}>{prayer.displayTime}</ThemedText>
                <Pressable
                  onPress={() => togglePrayer(prayer.key)}
                  hitSlop={10}
                  accessibilityRole="switch"
                  accessibilityState={{ checked: adhanOn }}
                  accessibilityLabel={t('prayerTimes.adhanFor', { prayer: PRAYER_NAMES[prayer.key] })}
                >
                  <Ionicons
                    name={adhanOn ? 'volume-high' : 'volume-mute-outline'}
                    size={20}
                    color={adhanOn ? Palette.primaryShade3 : Palette.base500}
                  />
                </Pressable>
              </View>
            );
          })}
          <View style={styles.methodRow}>
            <ThemedText style={[styles.muted, styles.flexText]} numberOfLines={1}>
              {t(`prayerTimes.methods.${methodKey}`)} · {t(madhab === 'hanafi' ? 'prayerTimes.asrHanafiShort' : 'prayerTimes.asrStandardShort')}
            </ThemedText>
            <Pressable onPress={() => setMethodPickerVisible(true)} hitSlop={10} accessibilityRole="button">
              <ThemedText style={styles.link}>{t('prayerTimes.change')}</ThemedText>
            </Pressable>
          </View>
        </Appear>
      </>
    );
  }

  return (
    <View style={styles.flex}>
      <Stack.Screen
        options={{
          title: t('prayerTimes.title'),
          headerRight: () => (
            <Pressable onPress={() => setMethodPickerVisible(true)} hitSlop={8}>
              <Ionicons name="options-outline" size={22} color={Palette.white} />
            </Pressable>
          ),
        }}
      />
      <ScrollView style={styles.screen} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.dateRow}>
          <View style={styles.flexText}>
            <ThemedText style={styles.dateMain}>{gregorianDate}</ThemedText>
            <ThemedText style={styles.muted}>
              {hijri.day} {t(`calendar.hijriMonths.${hijri.month}`)} {hijri.year} {t('prayerTimes.ah')}
            </ThemedText>
          </View>
          <Pressable
            style={styles.calendarLink}
            onPress={() => router.navigate('/(screens)/calendar')}
            hitSlop={8}
            accessibilityRole="button"
          >
            <ThemedText style={styles.link}>{t('prayerTimes.calendarLink')}</ThemedText>
            <Ionicons name="chevron-forward" size={14} color={Palette.primaryShade3} style={flipInRtl} />
          </Pressable>
        </View>

        {renderPrayerContent()}
      </ScrollView>

      <LocationSheet visible={locationSheetVisible} onClose={() => setLocationSheetVisible(false)} />
      <MethodPickerSheet
        visible={methodPickerVisible}
        current={methodKey}
        onSelect={(key) => {
          setMethodKey(key).then(() => reschedule());
        }}
        madhab={madhab}
        onSelectMadhab={(next) => {
          setMadhab(next).then(() => reschedule());
        }}
        onClose={() => setMethodPickerVisible(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Palette.background,
  },
  content: {
    gap: Spacing.md,
    paddingBottom: Spacing.xl,
  },

  muted: { fontFamily: Fonts.regular, fontSize: FontSizes.xs, lineHeight: 16, color: Palette.base400 },
  link: { fontFamily: Fonts.semiBold, fontSize: FontSizes.xs + 1, color: Palette.primaryShade3 },
  flexText: { flex: 1 },
  dateRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, paddingHorizontal: Spacing.lg },
  dateMain: { fontFamily: Fonts.semiBold, fontSize: 15, lineHeight: 20, color: Palette.white },
  calendarLink: { flexDirection: 'row', alignItems: 'center', gap: 2 },

  skeletons: { paddingHorizontal: Spacing.lg, gap: Spacing.sm },
  centered: { paddingVertical: Spacing.xl, alignItems: 'center', justifyContent: 'center' },
  noLocationText: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.sm,
    color: Palette.base400,
    textAlign: 'center',
    paddingHorizontal: Spacing.lg,
  },

  nextCard: {
    marginHorizontal: Spacing.lg,
    backgroundColor: Palette.primaryShade1,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
  },
  nextRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginTop: 2 },
  nextName: { fontFamily: Fonts.bold, fontSize: 28, lineHeight: 36, color: Palette.white },
  nextTime: { fontFamily: Fonts.semiBold, fontSize: FontSizes.lg, color: Palette.white },
  nextCountdown: { fontFamily: Fonts.semiBold, fontSize: FontSizes.xs + 1, color: Palette.primaryShade3 },
  nextProgress: { marginTop: Spacing.sm + 4, gap: Spacing.xs + 2 },
  nextCaptions: { flexDirection: 'row', justifyContent: 'space-between' },

  list: { paddingHorizontal: Spacing.lg, marginTop: Spacing.xs },
  sectionLabel: {
    fontFamily: Fonts.medium,
    fontSize: FontSizes.xs,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    color: Palette.base400,
  },
  prayerRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, paddingVertical: 14 },
  prayerRowBorder: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: Palette.base700 },
  prayerNameCol: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  prayerName: { fontFamily: Fonts.semiBold, fontSize: FontSizes.md, color: Palette.white },
  prayerNameNext: { color: Palette.primaryShade3 },
  prayerTime: { fontFamily: Fonts.medium, fontSize: FontSizes.md, color: Palette.white, fontVariant: ['tabular-nums'] },
  passed: { color: Palette.base500 },
  nextBadge: {
    backgroundColor: Palette.secondaryTint,
    borderRadius: BorderRadius.full,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 1,
  },
  nextBadgeText: { fontFamily: Fonts.semiBold, fontSize: 11, lineHeight: 16, color: Palette.primaryShade3 },
  methodRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingTop: Spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Palette.base700,
  },

  flex: { flex: 1, backgroundColor: Palette.background },

  sheetContent: {
    padding: Spacing.lg,
    gap: Spacing.sm,
  },
  sheetTitle: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.md,
    color: Palette.white,
    marginBottom: Spacing.xs,
  },
  setLocationButton: {
    backgroundColor: Palette.primary,
    borderRadius: BorderRadius.full,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    marginTop: Spacing.md,
  },
  setLocationLabel: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.sm,
    color: Palette.white,
  },
  sheetSection: {
    fontFamily: Fonts.medium,
    fontSize: FontSizes.xs,
    color: Palette.base500,
    marginTop: Spacing.sm,
    marginBottom: Spacing.xs,
  },
  sheetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.sm,
    borderRadius: BorderRadius.md,
  },
  sheetRowActive: {
    backgroundColor: Palette.background,
  },
  sheetRowLabel: {
    flex: 1,
    fontFamily: Fonts.regular,
    fontSize: FontSizes.sm,
    color: Palette.base400,
  },
  sheetRowLabelActive: {
    fontFamily: Fonts.semiBold,
    color: Palette.white,
  },
});
