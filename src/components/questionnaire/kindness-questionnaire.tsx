import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { useRouter } from 'expo-router';

import { ReflectionConfirmation, SuccessConfirmation } from '@/components/questionnaire/confirmation-screens';
import { QuestionnaireShell } from '@/components/questionnaire/questionnaire-shell';
import { SelectOption } from '@/components/select-option';
import { ThemedText } from '@/components/themed-text';
import { Fonts, FontSizes, Palette, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/auth';
import { useLogActivity } from '@/hooks/use-activity-log';
import { useLoggedEntry } from '@/hooks/use-logged-entry';
import { goalStartDay } from '@/lib/goal-start';
import { asActs, type KindnessAct } from '@/lib/kindness';
import { alertLogNotSaved } from '@/lib/log-error';
import { dateKeyOf } from '@/lib/visiting';
import type { UserDeedConfig } from '@/types/deed';

type Phase = 'form' | 'success' | 'reflection';

export function KindnessQuestionnaire({
  configId,
  config,
}: Readonly<{ configId: string; config: UserDeedConfig | undefined }>) {
  const { t } = useTranslation();
  const router = useRouter();
  const { mutate: logActivity, isPending } = useLogActivity();
  const { retryRestore, user } = useAuth();
  const goalActs = asActs((config?.config as { acts?: unknown } | undefined)?.acts);

  const [done, setDone] = useState<KindnessAct[]>([]);
  const [none, setNone] = useState(false);
  const [phase, setPhase] = useState<Phase>('form');
  const [selectedDate, setSelectedDate] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), d.getDate());
  });
  const dateKey = dateKeyOf(selectedDate);

  useLoggedEntry(dateKey, config?.category_id.id, (entry) => {
    const value = entry?.value as { acts?: unknown } | null | undefined;
    const saved = asActs(value?.acts);
    setDone(saved);
    setNone(Array.isArray(value?.acts) && saved.length === 0);
  });

  const canSubmit = none || done.length > 0;

  function toggle(act: KindnessAct) {
    setNone(false);
    setDone(done.includes(act) ? done.filter((a) => a !== act) : [...done, act]);
  }

  function chooseNone() {
    setNone(!none);
    if (!none) setDone([]);
  }

  function handleSubmit() {
    if (!canSubmit) return;
    logActivity(
      {
        category_id: config?.category_id.id ?? '',
        user_deed_config_id: configId,
        date: dateKey,
        value: { acts: none ? [] : goalActs.filter((act) => done.includes(act)) },
      },
      {
        onSuccess: () => {
          if (!user?.has_activity) retryRestore();
          setPhase(none ? 'reflection' : 'success');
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
        <ThemedText style={styles.question}>{t('kindness.log.question')}</ThemedText>
        <ThemedText style={styles.quote}>{t('kindness.quote')}</ThemedText>
      </View>

      <View style={styles.list}>
        {goalActs.map((act) => (
          <SelectOption
            key={act}
            multiSelect
            label={t(`kindness.acts.${act}`)}
            selected={done.includes(act)}
            onPress={() => toggle(act)}
          />
        ))}
      </View>

      <SelectOption multiSelect label={t('kindness.log.none')} selected={none} onPress={chooseNone} />
    </QuestionnaireShell>
  );
}

const styles = StyleSheet.create({
  section: { gap: Spacing.sm },
  question: { fontFamily: Fonts.bold, fontSize: FontSizes.lg, lineHeight: 26, color: Palette.white },
  quote: { fontFamily: Fonts.regular, fontStyle: 'italic', fontSize: FontSizes.sm, color: Palette.base300 },
  list: { gap: 2 },
});
