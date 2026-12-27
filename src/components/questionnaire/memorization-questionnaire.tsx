import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { useRouter } from 'expo-router';

import { Ionicons } from '@expo/vector-icons';
import { useQueryClient } from '@tanstack/react-query';

import { RangeSheet } from '@/components/memorization/surah-sheets';
import { ProgressBar } from '@/components/progress-bar';
import { ReflectionConfirmation, SuccessConfirmation } from '@/components/questionnaire/confirmation-screens';
import { QuestionnaireShell } from '@/components/questionnaire/questionnaire-shell';
import { SelectOption } from '@/components/select-option';
import { ThemedText } from '@/components/themed-text';
import { BorderRadius, Fonts, FontSizes, Palette, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/auth';
import { useLogActivity } from '@/hooks/use-activity-log';
import { useLoggedEntry } from '@/hooks/use-logged-entry';
import { MEMORIZATION_KEY, useMemorizationProgress } from '@/hooks/use-memorization';
import { goalStartDay } from '@/lib/goal-start';
import { alertLogNotSaved } from '@/lib/log-error';
import { asRanges, type AyahRange, countAyahs, rangeText } from '@/lib/surahs';
import { dateKeyOf } from '@/lib/visiting';
import type { UserDeedConfig } from '@/types/deed';

type Phase = 'form' | 'success' | 'reflection';
type Kind = 'new' | 'revised' | 'practice';

function Ranges({
  title,
  ranges,
  addLabel,
  onAdd,
  onRemove,
  onPractise,
}: Readonly<{
  title: string;
  ranges: AyahRange[];
  addLabel: string;
  onAdd: () => void;
  onRemove: (index: number) => void;
  onPractise: (range: AyahRange) => void;
}>) {
  const { t, i18n } = useTranslation();
  return (
    <View style={styles.block}>
      <ThemedText style={styles.sectionLabel}>{title}</ThemedText>
      {ranges.map((range, index) => (
        <View key={`${range.surah}:${range.from}`} style={styles.range}>
          <View style={styles.rangeText}>
            <ThemedText style={styles.rangeName}>{rangeText(range, i18n.language)}</ThemedText>
            <ThemedText style={styles.rangeHint}>
              {t('memorization.ayahs', { count: range.to - range.from + 1 })}
            </ThemedText>
          </View>
          <Pressable
            onPress={() => onPractise(range)}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={t('memorization.practice.open', { range: rangeText(range, i18n.language) })}
          >
            <Ionicons name="eye-off-outline" size={22} color={Palette.primaryShade3} />
          </Pressable>
          <Pressable
            onPress={() => onRemove(index)}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={t('memorization.log.remove', { range: rangeText(range, i18n.language) })}
          >
            <Ionicons name="close-circle" size={22} color={Palette.base400} />
          </Pressable>
        </View>
      ))}
      <Pressable style={styles.add} onPress={onAdd} accessibilityRole="button">
        <Ionicons name="add" size={18} color={Palette.primaryShade3} />
        <ThemedText style={styles.addText}>{addLabel}</ThemedText>
      </Pressable>
    </View>
  );
}

export function MemorizationQuestionnaire({
  configId,
  config,
}: Readonly<{ configId: string; config: UserDeedConfig | undefined }>) {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { mutate: logActivity, isPending } = useLogActivity();
  const { retryRestore, user } = useAuth();
  const progress = useMemorizationProgress();
  const target = Math.max(1, Math.floor(Number((config?.config as { target?: unknown } | undefined)?.target)) || 1);

  const [fresh, setFresh] = useState<AyahRange[]>([]);
  const [revised, setRevised] = useState<AyahRange[]>([]);
  const [none, setNone] = useState(false);
  const [adding, setAdding] = useState<Kind | null>(null);
  const [phase, setPhase] = useState<Phase>('form');
  const [selectedDate, setSelectedDate] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), d.getDate());
  });
  const dateKey = dateKeyOf(selectedDate);

  useLoggedEntry(dateKey, config?.category_id.id, (entry) => {
    const value = entry?.value as { new?: unknown; revised?: unknown } | null | undefined;
    const savedNew = asRanges(value?.new);
    const savedRevised = asRanges(value?.revised);
    setFresh(savedNew);
    setRevised(savedRevised);
    setNone(!!value && savedNew.length === 0 && savedRevised.length === 0);
  });

  const canSubmit = none || fresh.length > 0 || revised.length > 0;
  const newCount = countAyahs(fresh);

  const practise = (range: AyahRange) =>
    router.push({
      pathname: '/(screens)/memorize-practice',
      params: { surah: String(range.surah), from: String(range.from), to: String(range.to) },
    });

  function add(range: AyahRange) {
    if (adding === 'practice') {
      practise(range);
      return;
    }
    setNone(false);
    if (adding === 'new') setFresh(asRanges([...fresh, range]));
    else setRevised(asRanges([...revised, range]));
  }

  function chooseNone() {
    // What is listed stays in hand, so unticking brings it back.
    setNone(!none);
  }

  function handleSubmit() {
    if (!canSubmit) return;
    logActivity(
      {
        category_id: config?.category_id.id ?? '',
        user_deed_config_id: configId,
        date: dateKey,
        value: { new: none ? [] : fresh, revised: none ? [] : revised },
      },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: MEMORIZATION_KEY });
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

  const memorized = progress.data?.memorized ?? 0;
  const total = progress.data?.total ?? 0;

  return (
    <QuestionnaireShell
      onSubmit={handleSubmit}
      isPending={isPending}
      canSubmit={canSubmit}
      selectedDate={selectedDate}
      onDateChange={setSelectedDate}
      startDate={goalStartDay(config)}
    >
      {total > 0 ? (
        <View style={styles.card}>
          <ThemedText style={styles.cardLabel}>{t('memorization.progress.title')}</ThemedText>
          <ThemedText style={styles.cardValue}>
            {t('memorization.progress.value', {
              memorized: memorized.toLocaleString(i18n.language),
              total: total.toLocaleString(i18n.language),
            })}
          </ThemedText>
          <ProgressBar progress={(memorized / total) * 100} />
        </View>
      ) : null}

      <Pressable style={styles.practise} onPress={() => setAdding('practice')} accessibilityRole="button">
        <Ionicons name="eye-off-outline" size={20} color={Palette.white} />
        <View style={styles.practiseText}>
          <ThemedText style={styles.practiseTitle}>{t('memorization.practice.title')}</ThemedText>
          <ThemedText style={styles.hint}>{t('memorization.practice.about')}</ThemedText>
        </View>
        <Ionicons name="chevron-forward" size={18} color={Palette.base400} />
      </Pressable>

      <View style={styles.block}>
        <ThemedText style={styles.question}>{t('memorization.log.question')}</ThemedText>
        <ThemedText style={styles.hint}>{t('memorization.log.hint', { count: target })}</ThemedText>
      </View>

      {none ? null : (
        <>
      <Ranges
        title={
          fresh.length > 0
            ? t('memorization.log.newTitleCount', { done: newCount, target })
            : t('memorization.log.newTitle')
        }
        ranges={fresh}
        addLabel={t('memorization.log.addNew')}
        onAdd={() => setAdding('new')}
        onRemove={(index) => setFresh(fresh.filter((_r, i) => i !== index))}
        onPractise={practise}
      />

      <Ranges
        title={t('memorization.log.revisedTitle')}
        ranges={revised}
        addLabel={t('memorization.log.addRevised')}
        onAdd={() => setAdding('revised')}
        onRemove={(index) => setRevised(revised.filter((_r, i) => i !== index))}
        onPractise={practise}
      />
        </>
      )}

      <SelectOption multiSelect label={t('memorization.log.none')} selected={none} onPress={chooseNone} />

      <RangeSheet
        visible={adding !== null}
        title={t(
          adding === 'practice'
            ? 'memorization.practice.pick'
            : adding === 'revised'
              ? 'memorization.log.addRevised'
              : 'memorization.log.addNew',
        )}
        firstSpan={adding === 'revised' ? undefined : target}
        addLabel={adding === 'practice' ? t('memorization.practice.start') : undefined}
        onAdd={add}
        onClose={() => setAdding(null)}
      />
    </QuestionnaireShell>
  );
}

const styles = StyleSheet.create({
  block: { gap: Spacing.sm },
  question: { fontFamily: Fonts.bold, fontSize: FontSizes.lg, lineHeight: 26, color: Palette.white },
  hint: { fontFamily: Fonts.regular, fontSize: FontSizes.sm, color: Palette.base400 },
  sectionLabel: { fontFamily: Fonts.medium, fontSize: FontSizes.sm, color: Palette.base300 },
  card: {
    gap: Spacing.sm,
    backgroundColor: Palette.primaryShade1,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
  },
  cardLabel: { fontFamily: Fonts.medium, fontSize: FontSizes.sm, color: Palette.base300 },
  cardValue: { fontFamily: Fonts.semiBold, fontSize: FontSizes.lg, color: Palette.white },
  practise: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Palette.primaryShade1,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
  },
  practiseText: { flex: 1, gap: 2 },
  practiseTitle: { fontFamily: Fonts.semiBold, fontSize: FontSizes.md, color: Palette.white },
  range: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Palette.primaryShade1,
    borderRadius: BorderRadius.lg,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
  },
  rangeText: { flex: 1, gap: 2 },
  rangeName: { fontFamily: Fonts.medium, fontSize: FontSizes.md, color: Palette.white },
  rangeHint: { fontFamily: Fonts.regular, fontSize: FontSizes.xs, color: Palette.base400 },
  add: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: Palette.primaryShade2,
    borderRadius: BorderRadius.lg,
    paddingVertical: Spacing.md,
  },
  addText: { fontFamily: Fonts.medium, fontSize: FontSizes.sm, color: Palette.primaryShade3 },
});
