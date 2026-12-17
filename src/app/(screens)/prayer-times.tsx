import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Image } from 'expo-image';
import { Stack, useRouter } from 'expo-router';

import { Ionicons } from '@expo/vector-icons';

import { BottomSheet } from '@/components/bottom-sheet';
import { LocationSheet } from '@/components/location-sheet';
import { ProgressBar } from '@/components/progress-bar';
import { ThemedText } from '@/components/themed-text';
import { BorderRadius, Fonts, FontSizes, LineHeights, Palette, Spacing } from '@/constants/theme';
import { useAdhanSettings } from '@/hooks/use-adhan-settings';
import {
  CALCULATION_METHODS,
  type CalculationMethodKey,
  type MadhabKey,
  useCalculationMethod,
} from '@/hooks/use-calculation-method';
import { formatCountdown, type PrayerKey, usePrayerTimes } from '@/hooks/use-prayer-times';
import { toHijri } from '@/lib/hijri';

const GREGORIAN_DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const GREGORIAN_MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

function CountdownBadge({ targetMs, nowMs }: Readonly<{ targetMs: number; nowMs: number }>) {
  const { t } = useTranslation();
  const result = formatCountdown(targetMs, nowMs);

  let label: string;
  if (result === 'passed') {
    label = t('prayerTimes.passed');
  } else if (result.unit === 'mins') {
    label = t('prayerTimes.inMins', { count: result.count });
  } else if (result.unit === 'hrs') {
    label = result.mins > 0
      ? t('prayerTimes.inHrsMins', { hrs: result.hrs, mins: result.mins })
      : t('prayerTimes.inHrs', { count: result.hrs });
  } else {
    label = t('prayerTimes.inDays', { count: result.count });
  }

  const isPassed = result === 'passed';

  return (
    <View style={[styles.badge, isPassed && styles.badgePassed]}>
      <ThemedText style={[styles.badgeText, isPassed && styles.badgeTextPassed]}>
        {label}
      </ThemedText>
    </View>
  );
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
          {(Object.entries(CALCULATION_METHODS) as [CalculationMethodKey, string][]).map(([key, name]) => {
            const isActive = key === current;
            return (
              <Pressable
                key={key}
                style={[styles.sheetRow, isActive && styles.sheetRowActive]}
                onPress={() => { onSelect(key); onClose(); }}
              >
                <ThemedText style={[styles.sheetRowLabel, isActive && styles.sheetRowLabelActive]}>
                  {name}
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
  const { t } = useTranslation();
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

  const gregorianDay = now.getDate();
  const gregorianDayName = GREGORIAN_DAYS[now.getDay()];
  const gregorianMonth = GREGORIAN_MONTHS[now.getMonth()];
  const gregorianYear = now.getFullYear();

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
        <View style={styles.centered}>
          <ActivityIndicator color={Palette.accent} />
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
        <ThemedText style={styles.sectionTitle}>{t('dashboard.nextPrayer')}</ThemedText>
        <View style={styles.nextPrayerCard}>
          <ThemedText style={styles.nextPrayerLabel}>{t('prayerTimes.yourNextPrayer')}</ThemedText>
          <View style={styles.nextPrayerRow}>
            <View style={styles.nextPrayerSide}>
              <ThemedText style={styles.nextPrayerName}>
                {currentPrayer ? PRAYER_NAMES[currentPrayer.key] : '—'}
              </ThemedText>
              <ThemedText style={styles.nextPrayerTime}>{currentPrayer?.displayTime ?? ''}</ThemedText>
            </View>
            <View style={styles.nextPrayerCenter}>
              {nextPrayer && <CountdownBadge targetMs={nextPrayer.timeMs} nowMs={nowMs} />}
            </View>
            <View style={[styles.nextPrayerSide, styles.nextPrayerSideRight]}>
              <ThemedText style={styles.nextPrayerName}>
                {nextPrayer ? PRAYER_NAMES[nextPrayer.key] : '—'}
              </ThemedText>
              <ThemedText style={styles.nextPrayerTime}>{nextPrayer?.displayTime ?? ''}</ThemedText>
            </View>
          </View>
          {progress !== null && (
            <ProgressBar progress={Math.round(progress * 100)} height={3} />
          )}
        </View>

        <ThemedText style={styles.sectionTitle}>{t('prayerTimes.todaysPrayerTimes')}</ThemedText>
        <View style={styles.prayerList}>
          {prayers.map((prayer, index) => {
            const isCurrent = index === currentIndex;
            return (
              <View
                key={prayer.key}
                style={[styles.prayerRow, isCurrent && styles.prayerRowCurrent]}
              >
                <View style={styles.prayerNameCol}>
                  <ThemedText style={[styles.prayerName, isCurrent && styles.prayerNameCurrent]}>
                    {PRAYER_NAMES[prayer.key]}
                  </ThemedText>
                  <ThemedText style={styles.prayerTime}>{prayer.displayTime}</ThemedText>
                </View>
                <CountdownBadge targetMs={prayer.timeMs} nowMs={nowMs} />
                <Pressable onPress={() => togglePrayer(prayer.key)} hitSlop={8}>
                  <Ionicons
                    name={isEnabled(prayer.key) ? 'volume-high' : 'volume-mute-outline'}
                    size={20}
                    color={isEnabled(prayer.key) ? Palette.accent : Palette.base500}
                  />
                </Pressable>
              </View>
            );
          })}
        </View>
      </>
    );
  }

  return (
    <View style={styles.flex}>
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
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

      <Image
        source={require('@/assets/images/goals/salat.png')}
        style={styles.hero}
        contentFit="contain"
      />

      <View style={styles.dateCard}>
        <View style={styles.dateRow}>
          <View style={styles.dateColumn}>
            <ThemedText style={styles.dayNumber}>
              {'🌙 '}{hijri.day}
            </ThemedText>
            <ThemedText style={styles.dateLine} numberOfLines={2}>
              {hijri.dayName},{'\n'}{hijri.monthName} {hijri.year} {t('prayerTimes.ah')}
            </ThemedText>
          </View>

          <View style={styles.dateDivider} />

          <View style={styles.dateColumn}>
            <ThemedText style={styles.dayNumber}>{gregorianDay}</ThemedText>
            <ThemedText style={styles.dateLine} numberOfLines={2}>
              {gregorianDayName},{'\n'}{gregorianMonth} {gregorianYear} {t('prayerTimes.ce')}
            </ThemedText>
          </View>
        </View>

        <Pressable
          style={styles.viewCalendarLink}
          onPress={() => router.navigate('/(screens)/calendar')}
          hitSlop={8}
        >
          <ThemedText style={styles.viewCalendarText}>{t('prayerTimes.viewCalendar')}</ThemedText>
          <Ionicons name="chevron-forward" size={14} color={Palette.primaryShade3} />
        </Pressable>
      </View>

      {renderPrayerContent()}
    </ScrollView>

<LocationSheet visible={locationSheetVisible} onClose={() => setLocationSheetVisible(false)} />
        <MethodPickerSheet
      visible={methodPickerVisible}
      current={methodKey}
      onSelect={(key) => { setMethodKey(key).then(() => reschedule()); }}
      madhab={madhab}
      onSelectMadhab={(next) => { setMadhab(next).then(() => reschedule()); }}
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

  hero: {
    width: '100%',
    height: 180,
  },

  dateCard: {
    marginHorizontal: Spacing.lg,
    backgroundColor: Palette.primaryShade1,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  dateRow: {
    flexDirection: 'row',
    gap: Spacing.md,
  },
  dateColumn: {
    flex: 1,
    gap: 4,
  },
  dayNumber: {
    fontFamily: Fonts.bold,
    fontSize: FontSizes.xxl,
    color: Palette.white,
    lineHeight: LineHeights.xxl,
  },
  dateLine: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.xs,
    color: Palette.base400,
    lineHeight: LineHeights.xs * 1.6,
  },
  dateDivider: {
    width: 1,
    backgroundColor: Palette.base700,
    marginVertical: 4,
  },
  viewCalendarLink: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 4,
  },
  viewCalendarText: {
    fontFamily: Fonts.medium,
    fontSize: FontSizes.sm,
    color: Palette.primaryShade3,
  },

  centered: {
    paddingVertical: Spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
  },
  noLocationText: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.sm,
    color: Palette.base400,
    textAlign: 'center',
    paddingHorizontal: Spacing.lg,
  },

  // Section title
  sectionTitle: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.md,
    color: Palette.white,
    paddingHorizontal: Spacing.lg,
  },

  // Next prayer card
  nextPrayerCard: {
    marginHorizontal: Spacing.lg,
    backgroundColor: Palette.primaryShade1,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  nextPrayerLabel: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.xs,
    color: Palette.base400,
  },
  nextPrayerRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  nextPrayerSide: {
    flex: 1,
    gap: 2,
  },
  nextPrayerSideRight: {
    alignItems: 'flex-end',
  },
  nextPrayerCenter: {
    paddingHorizontal: Spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nextPrayerName: {
    fontFamily: Fonts.bold,
    fontSize: FontSizes.lg,
    color: Palette.white,
  },
  nextPrayerTime: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.sm,
    color: Palette.base400,
  },
  // Prayer list
  prayerList: {
    marginHorizontal: Spacing.lg,
    backgroundColor: Palette.primaryShade1,
    borderRadius: BorderRadius.lg,
    overflow: 'hidden',
  },
  prayerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: Palette.background,
  },
  prayerRowCurrent: {
    backgroundColor: Palette.secondaryTint,
  },
  prayerNameCol: {
    flex: 1,
    gap: 2,
  },
  prayerName: {
    fontFamily: Fonts.bold,
    fontSize: FontSizes.lg,
    color: Palette.white,
  },
  prayerNameCurrent: {
    color: Palette.primaryShade3,
  },
  prayerTime: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.xs,
    color: Palette.base400,
  },

  // Badge
  badge: {
    backgroundColor: Palette.background,
    borderRadius: BorderRadius.full,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  badgePassed: {
    backgroundColor: 'transparent',
  },
  badgeText: {
    fontFamily: Fonts.medium,
    fontSize: 11,
    color: Palette.primaryShade3,
  },
  badgeTextPassed: {
    color: Palette.base500,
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
