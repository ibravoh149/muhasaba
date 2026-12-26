import { useRef, useState } from 'react';
import { Pressable, type ScrollViewInstance, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { useRouter } from 'expo-router';

import { Ionicons } from '@expo/vector-icons';

import { SelectOption } from '@/components/select-option';
import { ThemedButton } from '@/components/themed-button';
import { ThemedInput } from '@/components/themed-input';
import { ThemedText } from '@/components/themed-text';
import { BorderRadius, Fonts, FontSizes, Palette, Spacing } from '@/constants/theme';
import { useUpdateDeedCategory } from '@/hooks/use-deed-configs';
import i18n from '@/i18n';
import { COUNT_MAX, deviceCurrency, parseAmount, type Period } from '@/lib/alms';
import { alertChangeNotSaved } from '@/lib/log-error';
import { DeedFrequency } from '@/types/deed';

import { GoalConfigShell } from './goal-config-shell';
import { SuccessModal } from './success-modal';

const WEEK = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'] as const;
const PERIODS: Period[] = ['week', 'month'];

type How = 'daily' | 'days' | 'count';
type SavedAlms = {
  frequency?: string;
  target?: number | string;
  period?: string | null;
  target_days?: string[];
  amount_target?: number | null;
  amount_period?: string | null;
  currency?: string | null;
};

function dayLabel(index: number): string {
  // 1 Jan 2023 was a Sunday, so index 0 is Sunday.
  return new Intl.DateTimeFormat(i18n.language, { weekday: 'short' }).format(new Date(2023, 0, 1 + index));
}

const asPeriod = (value: unknown): Period => (value === 'week' ? 'week' : 'month');

function PeriodChips({ value, onChange }: Readonly<{ value: Period; onChange: (period: Period) => void }>) {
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

export function AlmsConfig({
  configId,
  existingConfig,
  isConfigured,
}: Readonly<{ configId: string; existingConfig?: Record<string, unknown>; isConfigured: boolean }>) {
  const { t } = useTranslation();
  const router = useRouter();
  const updateMutation = useUpdateDeedCategory();
  const scrollRef = useRef<ScrollViewInstance>(null);
  const showEnd = () => setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 350);
  const saved = (isConfigured ? existingConfig : undefined) as SavedAlms | undefined;
  const savedTimes = Math.floor(Number(saved?.target));

  const [how, setHow] = useState<How>(() => {
    if (saved?.frequency === DeedFrequency.Count) return 'count';
    if (saved?.frequency === DeedFrequency.Weekly && saved.target_days?.length) return 'days';
    return saved ? 'daily' : 'days';
  });
  const [days, setDays] = useState<Set<string>>(
    () => new Set(saved?.frequency === DeedFrequency.Weekly && saved.target_days?.length ? saved.target_days : ['fri']),
  );
  const [period, setPeriod] = useState<Period>(asPeriod(saved?.period));
  const [times, setTimes] = useState(saved?.frequency === DeedFrequency.Count && savedTimes >= 1 ? savedTimes : 4);
  const [wantsAmount, setWantsAmount] = useState(typeof saved?.amount_target === 'number');
  const [amountText, setAmountText] = useState(saved?.amount_target ? String(saved.amount_target) : '');
  const [amountPeriod, setAmountPeriod] = useState<Period>(asPeriod(saved?.amount_period));
  const [currency, setCurrency] = useState(saved?.currency ?? deviceCurrency());
  const [showSuccess, setShowSuccess] = useState(false);

  const shownTimes = Math.min(times, COUNT_MAX[period]);
  const amount = parseAmount(amountText);
  const currencyOk = /^[A-Z]{3}$/.test(currency);
  const amountOk = !wantsAmount || (amount !== null && currencyOk);
  const canSubmit = (how !== 'days' || days.size > 0) && amountOk;

  function toggleDay(day: string) {
    setDays((prev) => {
      const next = new Set(prev);
      if (next.has(day)) next.delete(day);
      else next.add(day);
      return next;
    });
  }

  function handleSubmit() {
    const schedule =
      how === 'count'
        ? { frequency: DeedFrequency.Count, target: shownTimes, period }
        : how === 'days'
          ? { frequency: DeedFrequency.Weekly, target_days: WEEK.filter((d) => days.has(d)) }
          : { frequency: DeedFrequency.Daily };
    updateMutation.mutate(
      {
        user_deed_config_id: configId,
        key: 'almsGiving',
        almsGiving: {
          ...schedule,
          ...(wantsAmount && amount !== null
            ? { amount_target: amount, amount_period: amountPeriod, currency }
            : { amount_target: null }),
        },
      },
      { onSuccess: () => setShowSuccess(true), onError: alertChangeNotSaved },
    );
  }

  return (
    <>
      <GoalConfigShell
        categoryKey="almsGiving"
        scrollRef={scrollRef}
        footer={
          <ThemedButton
            label={updateMutation.isPending ? '' : t('goalConfig.setTarget')}
            onPress={handleSubmit}
            disabled={!canSubmit || updateMutation.isPending}
            loading={updateMutation.isPending}
          />
        }
      >
        <View style={styles.section}>
          <ThemedText style={styles.title}>{t('alms.setup.title')}</ThemedText>
          <ThemedText style={styles.subtitle}>{t('alms.setup.anyKind')}</ThemedText>
        </View>

        <View style={styles.section}>
          <ThemedText style={styles.sectionLabel}>{t('alms.setup.howOften')}</ThemedText>
          <View style={styles.list}>
            <SelectOption
              label={t('goalConfig.fastingSetup.everyDay')}
              selected={how === 'daily'}
              onPress={() => setHow('daily')}
            />
            <SelectOption
              label={t('alms.setup.chosenDays')}
              description={t('alms.setup.chosenDaysHint')}
              selected={how === 'days'}
              onPress={() => setHow('days')}
            />
            <SelectOption
              label={t('alms.setup.numberOfTimes')}
              description={t('alms.setup.numberOfTimesHint')}
              selected={how === 'count'}
              onPress={() => setHow('count')}
            />
          </View>
          {how === 'days' ? (
            <>
              <View style={styles.days}>
                {WEEK.map((day, index) => {
                  const on = days.has(day);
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
              {days.size === 0 ? (
                <ThemedText style={styles.subtitle}>{t('goalConfig.fastingSetup.pickADay')}</ThemedText>
              ) : null}
            </>
          ) : null}
          {how === 'count' ? (
            <>
              <PeriodChips value={period} onChange={setPeriod} />
              <View style={styles.stepper}>
                <Pressable
                  style={[styles.step, shownTimes <= 1 && styles.stepOff]}
                  disabled={shownTimes <= 1}
                  onPress={() => setTimes(shownTimes - 1)}
                  accessibilityRole="button"
                  accessibilityLabel={t('kinship.fewer')}
                >
                  <Ionicons name="remove" size={22} color={Palette.white} />
                </Pressable>
                <ThemedText style={styles.count}>{t(`alms.times_${period}`, { count: shownTimes })}</ThemedText>
                <Pressable
                  style={[styles.step, shownTimes >= COUNT_MAX[period] && styles.stepOff]}
                  disabled={shownTimes >= COUNT_MAX[period]}
                  onPress={() => setTimes(shownTimes + 1)}
                  accessibilityRole="button"
                  accessibilityLabel={t('kinship.more')}
                >
                  <Ionicons name="add" size={22} color={Palette.white} />
                </Pressable>
              </View>
            </>
          ) : null}
        </View>

        <View style={styles.section}>
          <ThemedText style={styles.sectionLabel}>{t('alms.setup.amountTitle')}</ThemedText>
          <View style={styles.list}>
            <SelectOption
              label={t('alms.setup.noTarget')}
              description={t('alms.setup.noTargetHint')}
              selected={!wantsAmount}
              onPress={() => setWantsAmount(false)}
            />
            <SelectOption
              label={t('alms.setup.setTarget')}
              description={t('alms.setup.setTargetHint')}
              selected={wantsAmount}
              onPress={() => {
                setWantsAmount(true);
                showEnd();
              }}
            />
          </View>
          {wantsAmount ? (
            <>
              <View style={styles.amountRow}>
                <ThemedInput
                  containerStyle={styles.currency}
                  accessibilityLabel={t('alms.setup.currency')}
                  onFocus={showEnd}
                  value={currency}
                  onChangeText={(text) => setCurrency(text.replace(/[^A-Za-z]/g, '').toUpperCase())}
                  maxLength={3}
                  autoCapitalize="characters"
                  autoCorrect={false}
                  error={currencyOk ? undefined : ' '}
                />
                <ThemedInput
                  containerStyle={styles.amount}
                  accessibilityLabel={t('alms.amount')}
                  onFocus={showEnd}
                  placeholder={t('alms.amount')}
                  value={amountText}
                  onChangeText={setAmountText}
                  keyboardType="decimal-pad"
                  maxLength={13}
                />
              </View>
              {currencyOk ? null : <ThemedText style={styles.error}>{t('alms.setup.currencyHint')}</ThemedText>}
              {amountText !== '' && amount === null ? (
                <ThemedText style={styles.error}>{t('alms.amountInvalid')}</ThemedText>
              ) : null}
              <PeriodChips value={amountPeriod} onChange={setAmountPeriod} />
            </>
          ) : null}
        </View>
      </GoalConfigShell>

      <SuccessModal
        visible={showSuccess}
        title={t('goalConfig.targetSet', { name: t('goals.almsGiving') })}
        onDone={() => {
          setShowSuccess(false);
          router.back();
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  section: { paddingHorizontal: Spacing.lg, gap: Spacing.sm },
  title: { fontFamily: Fonts.bold, fontSize: FontSizes.lg, lineHeight: 26, color: Palette.white },
  sectionLabel: { fontFamily: Fonts.medium, fontSize: FontSizes.sm, color: Palette.base300 },
  subtitle: { fontFamily: Fonts.regular, fontSize: FontSizes.sm, color: Palette.base400 },
  error: { fontFamily: Fonts.regular, fontSize: FontSizes.sm, color: Palette.danger },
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
  amountRow: { flexDirection: 'row', gap: Spacing.sm },
  currency: { width: 84 },
  amount: { flex: 1 },
});
