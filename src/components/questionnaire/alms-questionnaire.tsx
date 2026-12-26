import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { useLocalSearchParams, useRouter } from 'expo-router';

import { ReflectionConfirmation, SuccessConfirmation } from '@/components/questionnaire/confirmation-screens';
import { QuestionnaireShell } from '@/components/questionnaire/questionnaire-shell';
import { SelectOption } from '@/components/select-option';
import { ThemedInput } from '@/components/themed-input';
import { ThemedText } from '@/components/themed-text';
import { BorderRadius, Fonts, FontSizes, Palette, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/auth';
import { useLogActivity } from '@/hooks/use-activity-log';
import { useAlmsRecipients } from '@/hooks/use-alms';
import { useLoggedEntry } from '@/hooks/use-logged-entry';
import { ALMS_KINDS, type AlmsKind, deviceCurrency, parseAmount } from '@/lib/alms';
import { goalStartDay } from '@/lib/goal-start';
import { alertLogNotSaved } from '@/lib/log-error';
import type { UserDeedConfig } from '@/types/deed';

type Phase = 'form' | 'success' | 'reflection';
type Logged = { gave?: unknown; kinds?: unknown; amount?: unknown; recipient_id?: unknown };

function Chip({ label, on, onPress }: Readonly<{ label: string; on: boolean; onPress: () => void }>) {
  return (
    <Pressable
      style={[styles.chip, on && styles.chipOn]}
      onPress={onPress}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: on }}
    >
      <ThemedText style={[styles.chipText, on && styles.chipTextOn]} numberOfLines={1}>
        {label}
      </ThemedText>
    </Pressable>
  );
}

export function AlmsQuestionnaire({
  configId,
  config,
}: Readonly<{ configId: string; config: UserDeedConfig | undefined }>) {
  const { t } = useTranslation();
  const router = useRouter();
  const { recipientId } = useLocalSearchParams<{ recipientId?: string }>();
  const { mutate: logActivity, isPending } = useLogActivity();
  const { retryRestore, user } = useAuth();
  const { data: recipients = [] } = useAlmsRecipients();
  const currency = (config?.config as { currency?: string | null } | undefined)?.currency ?? deviceCurrency();

  const [kinds, setKinds] = useState<Set<AlmsKind>>(() => new Set(recipientId ? ['money'] : []));
  const [amountText, setAmountText] = useState('');
  const [recipient, setRecipient] = useState<string | null>(recipientId ?? null);
  const [didNotGive, setDidNotGive] = useState(false);
  const [phase, setPhase] = useState<Phase>('form');
  const [selectedDate, setSelectedDate] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), d.getDate());
  });

  const dateKey = [
    selectedDate.getFullYear(),
    String(selectedDate.getMonth() + 1).padStart(2, '0'),
    String(selectedDate.getDate()).padStart(2, '0'),
  ].join('-');

  useLoggedEntry(dateKey, config?.category_id.id, (entry) => {
    const value = entry?.value as Logged | null | undefined;
    const gave = value?.gave === true;
    const saved = gave && Array.isArray(value?.kinds) ? (value.kinds as AlmsKind[]) : [];
    setKinds(new Set(saved.filter((kind) => ALMS_KINDS.includes(kind))));
    setAmountText(gave && typeof value?.amount === 'number' ? String(value.amount) : '');
    setRecipient(gave && typeof value?.recipient_id === 'string' ? value.recipient_id : null);
    setDidNotGive(value?.gave === false);
  });

  const amount = parseAmount(amountText);
  const amountOk = amountText.trim() === '' || amount !== null;
  const canSubmit = didNotGive || (kinds.size > 0 && amountOk);

  function toggleKind(kind: AlmsKind) {
    setDidNotGive(false);
    setKinds((prev) => {
      const next = new Set(prev);
      if (next.has(kind)) next.delete(kind);
      else next.add(kind);
      return next;
    });
  }

  function chooseDidNotGive() {
    if (didNotGive) {
      setDidNotGive(false);
      return;
    }
    setDidNotGive(true);
    setKinds(new Set());
    setAmountText('');
    setRecipient(null);
  }

  function handleSubmit() {
    if (!canSubmit) return;
    logActivity(
      {
        category_id: config?.category_id.id ?? '',
        user_deed_config_id: configId,
        date: dateKey,
        value: didNotGive
          ? { gave: false }
          : { gave: true, kinds: ALMS_KINDS.filter((k) => kinds.has(k)), amount, recipient_id: recipient },
      },
      {
        onSuccess: () => {
          if (!user?.has_activity) retryRestore();
          setPhase(didNotGive ? 'reflection' : 'success');
        },
        onError: alertLogNotSaved,
      },
    );
  }

  const leave = {
    onUpdateAnother: () => router.replace('/(tabs)/goals'),
    onGoHome: () => router.replace('/(tabs)/'),
  };
  if (phase === 'success') return <SuccessConfirmation about="general" {...leave} />;
  if (phase === 'reflection') return <ReflectionConfirmation {...leave} />;

  return (
    <QuestionnaireShell
      onSubmit={handleSubmit}
      isPending={isPending}
      canSubmit={canSubmit}
      selectedDate={selectedDate}
      onDateChange={setSelectedDate}
      startDate={goalStartDay(config)}
    >
      <View style={styles.section}>
        <ThemedText style={styles.question}>{t('alms.log.question')}</ThemedText>
        <ThemedText style={styles.quote}>{t('alms.quote')}</ThemedText>
      </View>

      <View style={styles.section}>
        <ThemedText style={styles.label}>{t('alms.log.what')}</ThemedText>
        <View style={styles.chips}>
          {ALMS_KINDS.map((kind) => (
            <Chip key={kind} label={t(`alms.kinds.${kind}`)} on={kinds.has(kind)} onPress={() => toggleKind(kind)} />
          ))}
        </View>
      </View>

      {didNotGive ? null : (
        <>
          <View style={styles.section}>
            <ThemedText style={styles.label}>{t('alms.log.amountOptional', { currency })}</ThemedText>
            <ThemedInput
              accessibilityLabel={t('alms.amount')}
              placeholder={t('alms.log.amountPlaceholder')}
              value={amountText}
              onChangeText={setAmountText}
              keyboardType="decimal-pad"
              maxLength={13}
              error={amountOk ? undefined : t('alms.amountInvalid')}
            />
            <ThemedText style={styles.hint}>{t('alms.log.onlyYou')}</ThemedText>
          </View>

          <View style={styles.section}>
            <ThemedText style={styles.label}>{t('alms.log.toWhom')}</ThemedText>
            <View style={styles.chips}>
              {recipients.map((place) => (
                <Chip
                  key={place.id}
                  label={place.name}
                  on={recipient === place.id}
                  onPress={() => setRecipient(recipient === place.id ? null : place.id)}
                />
              ))}
              <Pressable
                style={styles.chip}
                onPress={() => router.push('/(screens)/alms-recipient')}
                accessibilityRole="button"
              >
                <ThemedText style={styles.chipNew}>{t('alms.log.newPlace')}</ThemedText>
              </Pressable>
            </View>
          </View>
        </>
      )}

      <SelectOption multiSelect label={t('alms.log.didNotGive')} selected={didNotGive} onPress={chooseDidNotGive} />
    </QuestionnaireShell>
  );
}

const styles = StyleSheet.create({
  section: { gap: Spacing.sm },
  question: { fontFamily: Fonts.bold, fontSize: FontSizes.lg, lineHeight: 26, color: Palette.white },
  quote: { fontFamily: Fonts.regular, fontStyle: 'italic', fontSize: FontSizes.sm, color: Palette.base300 },
  label: {
    fontFamily: Fonts.medium,
    fontSize: FontSizes.xs,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    color: Palette.base400,
  },
  hint: { fontFamily: Fonts.regular, fontSize: FontSizes.xs, color: Palette.base500 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  chip: {
    maxWidth: '100%',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.full,
    backgroundColor: Palette.primaryShade1,
  },
  chipOn: { backgroundColor: Palette.primary },
  chipText: { fontFamily: Fonts.regular, fontSize: FontSizes.sm, color: Palette.base300 },
  chipTextOn: { fontFamily: Fonts.semiBold, color: Palette.white },
  chipNew: { fontFamily: Fonts.medium, fontSize: FontSizes.sm, color: Palette.primaryShade3 },
});
