import { useRef, useState } from 'react';
import { type ScrollViewInstance, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { useRouter } from 'expo-router';

import { SelectOption } from '@/components/select-option';
import { ThemedButton } from '@/components/themed-button';
import { ThemedInput } from '@/components/themed-input';
import { ThemedText } from '@/components/themed-text';
import { Fonts, FontSizes, Palette, Spacing } from '@/constants/theme';
import { useUpdateDeedCategory } from '@/hooks/use-deed-configs';
import { deviceCurrency, parseAmount, type Period } from '@/lib/alms';
import { alertChangeNotSaved } from '@/lib/log-error';

import { GoalConfigShell } from './goal-config-shell';
import {
  asPeriod,
  PeriodChips,
  savedSchedule,
  type Schedule,
  scheduleOk,
  schedulePayload,
  SchedulePicker,
} from './schedule-picker';
import { SuccessModal } from './success-modal';

type SavedAlms = {
  frequency?: string;
  target?: number | string;
  period?: string | null;
  target_days?: string[];
  amount_target?: number | null;
  amount_period?: string | null;
  currency?: string | null;
};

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
  const [schedule, setSchedule] = useState<Schedule>(() => savedSchedule(saved));
  const [wantsAmount, setWantsAmount] = useState(typeof saved?.amount_target === 'number');
  const [amountText, setAmountText] = useState(saved?.amount_target ? String(saved.amount_target) : '');
  const [amountPeriod, setAmountPeriod] = useState<Period>(asPeriod(saved?.amount_period));
  const [currency, setCurrency] = useState(saved?.currency ?? deviceCurrency());
  const [showSuccess, setShowSuccess] = useState(false);

  const amount = parseAmount(amountText);
  const currencyOk = /^[A-Z]{3}$/.test(currency);
  const amountOk = !wantsAmount || (amount !== null && currencyOk);
  const canSubmit = scheduleOk(schedule) && amountOk;

  function handleSubmit() {
    updateMutation.mutate(
      {
        user_deed_config_id: configId,
        key: 'almsGiving',
        almsGiving: {
          ...schedulePayload(schedule),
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

        <SchedulePicker value={schedule} onChange={setSchedule} />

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
  amountRow: { flexDirection: 'row', gap: Spacing.sm },
  currency: { width: 84 },
  amount: { flex: 1 },
});
