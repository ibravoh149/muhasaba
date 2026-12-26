import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { useLocalSearchParams, useRouter } from 'expo-router';

import { AmountPicker } from '@/components/amount-picker';
import { SuccessConfirmation } from '@/components/questionnaire/confirmation-screens';
import { QuestionnaireShell } from '@/components/questionnaire/questionnaire-shell';
import { ThemedText } from '@/components/themed-text';
import { BorderRadius, Fonts, FontSizes, Palette, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/auth';
import { useLogActivity } from '@/hooks/use-activity-log';
import { useLoggedEntry } from '@/hooks/use-logged-entry';
import { goalStartDay } from '@/lib/goal-start';
import { alertLogNotSaved } from '@/lib/log-error';
import type { UserDeedConfig } from '@/types/deed';

const KINDS = ['book', 'class', 'lecture', 'course', 'memorising'] as const;
type Kind = (typeof KINDS)[number];

const NOTE_MAX = 200;
const LOG_PRESETS = {
  minutes: [5, 10, 15, 30, 60],
  pages: [2, 5, 10, 20],
} as const;

export function LearningQuestionnaire({
  configId,
  config,
}: Readonly<{ configId: string; config: UserDeedConfig | undefined }>) {
  const { t } = useTranslation();
  const router = useRouter();
  const { mutate: logActivity, isPending } = useLogActivity();
  const { retryRestore, user } = useAuth();

  const goal = config?.config as { unit?: string; target?: number | string } | undefined;
  const unit = goal?.unit === 'minutes' ? 'minutes' : 'pages';
  const target = typeof goal?.target === 'number' ? goal.target : null;

  // Minutes handed over by the book reader, added to what the day already has.
  const params = useLocalSearchParams<{ prefill?: string }>();
  const extra = unit === 'minutes' ? Math.max(0, Math.round(Number(params.prefill) || 0)) : 0;
  const [amount, setAmount] = useState<number | null>(extra || null);
  const [kind, setKind] = useState<Kind | null>(null);
  const [note, setNote] = useState('');
  const [done, setDone] = useState(false);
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
    const logged = entry?.value as { pages?: unknown; duration?: unknown; kind?: unknown; note?: unknown } | null;
    const saved = unit === 'minutes' ? logged?.duration : logged?.pages;
    setAmount(typeof saved === 'number' ? saved + extra : extra || null);
    setKind(KINDS.includes(logged?.kind as Kind) ? (logged?.kind as Kind) : null);
    setNote(typeof logged?.note === 'string' ? logged.note : '');
  });

  function handleSubmit() {
    if (amount === null) return;
    const trimmed = note.trim();
    logActivity(
      {
        category_id: config?.category_id.id ?? '',
        user_deed_config_id: configId,
        date: dateKey,
        value: {
          ...(unit === 'minutes' ? { duration: amount } : { pages: amount }),
          ...(kind ? { kind } : {}),
          ...(trimmed ? { note: trimmed } : {}),
        },
      },
      {
        onSuccess: () => {
          if (!user?.has_activity) retryRestore();
          setDone(true);
        },
        onError: alertLogNotSaved,
      },
    );
  }

  if (done) {
    return (
      <SuccessConfirmation
        about="general"
        onUpdateAnother={() => router.replace('/(tabs)/goals')}
        onGoHome={() => router.replace('/(tabs)/')}
      />
    );
  }

  const targetKey = unit === 'minutes' ? 'questionnaire.learning.targetMinutes' : 'questionnaire.learning.targetPages';

  return (
    <QuestionnaireShell
      onSubmit={handleSubmit}
      isPending={isPending}
      canSubmit={amount !== null}
      selectedDate={selectedDate}
      onDateChange={setSelectedDate}
      startDate={goalStartDay(config)}
    >
      <View style={styles.section}>
        <ThemedText style={styles.question}>
          {t(unit === 'minutes' ? 'questionnaire.learning.howLong' : 'questionnaire.learning.howMany')}
        </ThemedText>
        {target === null ? null : <ThemedText style={styles.hint}>{t(targetKey, { count: target })}</ThemedText>}
        <AmountPicker
          presets={LOG_PRESETS[unit]}
          value={amount}
          onChange={setAmount}
          formatLabel={(count) => t(unit === 'minutes' ? 'goalConfig.quran.mins' : 'goalConfig.quran.pages', { count })}
          otherPlaceholder={t('goalConfig.learningSetup.other')}
        />
      </View>

      <View style={styles.section}>
        <ThemedText style={styles.label}>{t('questionnaire.learning.kindLabel')}</ThemedText>
        <View style={styles.chips}>
          {KINDS.map((k) => {
            const on = kind === k;
            return (
              <Pressable
                key={k}
                style={[styles.chip, on && styles.chipOn]}
                onPress={() => setKind(on ? null : k)}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
              >
                <ThemedText style={[styles.chipText, on && styles.chipTextOn]}>
                  {t(`questionnaire.learning.kinds.${k}`)}
                </ThemedText>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={styles.section}>
        <ThemedText style={styles.label}>{t('questionnaire.learning.noteLabel')}</ThemedText>
        <TextInput
          style={styles.input}
          placeholder={t('questionnaire.learning.notePlaceholder')}
          placeholderTextColor={Palette.base500}
          value={note}
          onChangeText={setNote}
          maxLength={NOTE_MAX}
        />
      </View>
    </QuestionnaireShell>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: Spacing.sm,
  },
  question: {
    fontFamily: Fonts.bold,
    fontSize: FontSizes.lg,
    lineHeight: 26,
    color: Palette.white,
  },
  hint: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.sm,
    color: Palette.base400,
  },
  label: {
    fontFamily: Fonts.medium,
    fontSize: FontSizes.sm,
    color: Palette.base300,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs,
  },
  chip: {
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
    borderRadius: BorderRadius.full,
    backgroundColor: Palette.primaryShade1,
  },
  chipOn: {
    backgroundColor: Palette.primary,
  },
  chipText: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.sm,
    color: Palette.base400,
  },
  chipTextOn: {
    fontFamily: Fonts.semiBold,
    color: Palette.white,
  },
  input: {
    borderWidth: 1,
    borderColor: Palette.base700,
    borderRadius: BorderRadius.md,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.md,
    fontFamily: Fonts.regular,
    fontSize: FontSizes.md,
    color: Palette.white,
  },
});
