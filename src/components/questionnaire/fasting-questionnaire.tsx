import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { useRouter } from 'expo-router';

import {
  ExemptConfirmation,
  ReflectionConfirmation,
  SuccessConfirmation,
} from '@/components/questionnaire/confirmation-screens';
import { QuestionnaireShell } from '@/components/questionnaire/questionnaire-shell';
import { SelectOption } from '@/components/select-option';
import { ThemedText } from '@/components/themed-text';
import { Fonts, FontSizes, Palette, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/auth';
import { useLogActivity } from '@/hooks/use-activity-log';
import { useLoggedEntry } from '@/hooks/use-logged-entry';
import { goalStartDay } from '@/lib/goal-start';
import { alertLogNotSaved } from '@/lib/log-error';
import type { UserDeedConfig } from '@/types/deed';

type Answer = 'yes' | 'no' | 'excused';
type Phase = 'form' | 'excused' | 'success' | 'reflection';

export function FastingQuestionnaire({
  configId,
  config,
}: Readonly<{ configId: string; config: UserDeedConfig | undefined }>) {
  const { t } = useTranslation();
  const router = useRouter();
  const { mutate: logActivity, isPending } = useLogActivity();
  const { retryRestore, user } = useAuth();

  const [answer, setAnswer] = useState<Answer | null>(null);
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
    const fasted = (entry?.value as { fasted?: boolean } | null | undefined)?.fasted;
    if (entry?.status === 'exempt') setAnswer('excused');
    else if (typeof fasted === 'boolean') setAnswer(fasted ? 'yes' : 'no');
    else setAnswer(null);
  });

  function handleSubmit() {
    if (!answer) return;
    const base = {
      category_id: config?.category_id.id ?? '',
      user_deed_config_id: configId,
      date: dateKey,
    };
    const next: Record<Answer, Phase> = { yes: 'success', no: 'reflection', excused: 'excused' };
    logActivity(answer === 'excused' ? { ...base, status: 'exempt' } : { ...base, value: { fasted: answer === 'yes' } }, {
      onSuccess: () => {
        if (!user?.has_activity) retryRestore();
        setPhase(next[answer]);
      },
      onError: alertLogNotSaved,
    });
  }

  const leave = {
    onUpdateAnother: () => router.replace('/(tabs)/goals'),
    onGoHome: () => router.replace('/(tabs)/'),
  };
  if (phase === 'excused') {
    return (
      <ExemptConfirmation
        title={t('questionnaire.fasting.excusedTitle')}
        description={t('questionnaire.fasting.excusedNote')}
        {...leave}
      />
    );
  }
  if (phase === 'success') return <SuccessConfirmation about="general" {...leave} />;
  if (phase === 'reflection') return <ReflectionConfirmation {...leave} />;

  return (
    <QuestionnaireShell
      onSubmit={handleSubmit}
      isPending={isPending}
      canSubmit={answer !== null}
      selectedDate={selectedDate}
      onDateChange={setSelectedDate}
      startDate={goalStartDay(config)}
    >
      <View style={styles.section}>
        <ThemedText style={styles.question}>{t('questionnaire.fasting.question')}</ThemedText>
        <SelectOption
          label={t('questionnaire.fasting.yes')}
          selected={answer === 'yes'}
          onPress={() => setAnswer('yes')}
        />
        <SelectOption label={t('questionnaire.fasting.no')} selected={answer === 'no'} onPress={() => setAnswer('no')} />
        <SelectOption
          label={t('questionnaire.fasting.excused')}
          description={t('questionnaire.fasting.excusedHint')}
          selected={answer === 'excused'}
          onPress={() => setAnswer('excused')}
        />
        {answer === 'excused' ? (
          <ThemedText style={styles.note}>{t('questionnaire.fasting.excusedNote')}</ThemedText>
        ) : null}
      </View>
    </QuestionnaireShell>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: Spacing.xs,
  },
  question: {
    fontFamily: Fonts.bold,
    fontSize: FontSizes.lg,
    lineHeight: 26,
    color: Palette.white,
    marginBottom: Spacing.xs,
  },
  note: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.sm,
    color: Palette.base500,
    marginTop: Spacing.xs,
  },
});
