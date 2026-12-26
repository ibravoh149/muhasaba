import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { useFocusEffect, useRouter } from 'expo-router';

import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';

import { PressableScale } from '@/components/motion';
import { ReflectionConfirmation, SuccessConfirmation } from '@/components/questionnaire/confirmation-screens';
import { QuestionnaireShell } from '@/components/questionnaire/questionnaire-shell';
import { SelectOption } from '@/components/select-option';
import { ThemedText } from '@/components/themed-text';
import { BorderRadius, Fonts, FontSizes, Palette, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/auth';
import { useLogActivity } from '@/hooks/use-activity-log';
import { useAdhkar } from '@/hooks/use-adhkar';
import { loggedSets } from '@/hooks/use-adhkar-log';
import { useDailySummary } from '@/hooks/use-daily-summary';
import { useToday } from '@/hooks/use-today';
import { ADHKAR_ICONS, type AdhkarSetKey, chosenSets, setForHour } from '@/lib/adhkar';
import { finishedCount, saidCounts } from '@/lib/adhkar-progress';
import { goalStartDay } from '@/lib/goal-start';
import { alertLogNotSaved } from '@/lib/log-error';
import { flipInRtl } from '@/lib/rtl';
import type { UserDeedConfig } from '@/types/deed';

type Phase = 'form' | 'success' | 'reflection';

export function AdhkarQuestionnaire({
  configId,
  config,
}: Readonly<{ configId: string; config: UserDeedConfig | undefined }>) {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const { mutate: logActivity, isPending } = useLogActivity();
  const { retryRestore, user } = useAuth();
  const { data: content } = useAdhkar(i18n.language);
  const today = useToday();

  const sets = chosenSets(config?.config);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [noneSelected, setNoneSelected] = useState(false);
  const [phase, setPhase] = useState<Phase>('form');
  const [selectedDate, setSelectedDate] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), d.getDate());
  });
  // Bumped when the screen comes back in front, so reading progress made meanwhile shows.
  const [, setSeen] = useState(0);
  useFocusEffect(useCallback(() => setSeen((n) => n + 1), []));

  const dateKey = [
    selectedDate.getFullYear(),
    String(selectedDate.getMonth() + 1).padStart(2, '0'),
    String(selectedDate.getDate()).padStart(2, '0'),
  ].join('-');
  const isToday = dateKey === today;

  // The ticks follow what is saved for the day, also when the reading screen saved a set
  // while this form was open underneath it.
  const { data: summary, isSuccess } = useDailySummary(dateKey);
  const saved = isSuccess ? loggedSets(summary, config?.category_id.id) : undefined;
  const savedKey = saved === undefined ? null : `${dateKey}:${saved === null ? '-' : saved.join(',')}`;
  const [syncedKey, setSyncedKey] = useState<string | null>(null);
  if (savedKey !== null && savedKey !== syncedKey) {
    setSyncedKey(savedKey);
    setSelected(new Set(sets.filter((key) => saved?.includes(key))));
    setNoneSelected(saved?.length === 0);
  }

  const nowSet = isToday ? setForHour(new Date().getHours(), sets) : null;
  const ordered = nowSet ? [nowSet, ...sets.filter((key) => key !== nowSet)] : sets;

  function toggleNone() {
    setSelected(new Set());
    setNoneSelected((prev) => !prev);
  }

  function toggleSet(key: string) {
    setNoneSelected(false);
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  function handleSubmit() {
    const allDone = sets.length > 0 && sets.every((key) => selected.has(key));
    logActivity(
      {
        category_id: config?.category_id.id ?? '',
        user_deed_config_id: configId,
        date: dateKey,
        value: { sets: sets.filter((key) => selected.has(key)) },
      },
      {
        onSuccess: () => {
          setPhase(allDone ? 'success' : 'reflection');
          if (!user?.has_activity) retryRestore();
        },
        onError: alertLogNotSaved,
      },
    );
  }

  function progressText(key: AdhkarSetKey): string | null {
    const items = content?.sets.find((s) => s.key === key)?.items ?? [];
    if (items.length === 0) return null;
    const read = isToday ? finishedCount(saidCounts(user?.id, today, key), items) : 0;
    if (read > 0 && read < items.length) {
      return t('adhkar.continueAt', { read: read + 1, total: items.length });
    }
    return t('adhkar.itemCount', { count: items.length });
  }

  if (phase !== 'form') {
    const Confirmation = phase === 'success' ? SuccessConfirmation : ReflectionConfirmation;
    return (
      <Confirmation
        onUpdateAnother={() => router.replace('/(tabs)/goals')}
        onGoHome={() => router.replace('/(tabs)/')}
      />
    );
  }

  return (
    <QuestionnaireShell
      isExempt={false}
      showExemption={false}
      onExemptChange={() => {}}
      onSubmit={handleSubmit}
      isPending={isPending}
      canSubmit={noneSelected || selected.size > 0}
      selectedDate={selectedDate}
      onDateChange={setSelectedDate}
      startDate={goalStartDay(config)}
    >
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <ThemedText style={styles.sectionTitle}>{t('adhkar.logQuestion')}</ThemedText>
          <ThemedText style={styles.sectionSubtitle}>{t('adhkar.logSubtitle')}</ThemedText>
        </View>

        {ordered.map((key) => {
          const done = selected.has(key);
          const now = key === nowSet && !done;
          return (
            <View key={key} style={[styles.card, now && styles.cardNow, done && styles.cardDone]}>
              <PressableScale
                scaleTo={0.985}
                style={styles.cardMain}
                // Reading marks today's entry, so it is offered for today only.
                disabled={!isToday}
                onPress={() => router.push({ pathname: '/(screens)/adhkar-reader', params: { set: key } })}
                accessibilityRole="button"
                accessibilityLabel={`${t('adhkar.read')}: ${t(`adhkar.sets.${key}`)}`}
              >
                <View style={[styles.iconCircle, now && styles.iconCircleNow]}>
                  <MaterialCommunityIcons
                    name={ADHKAR_ICONS[key] as never}
                    size={24}
                    color={now ? Palette.background : Palette.accent}
                  />
                </View>
                <View style={styles.cardText}>
                  <View style={styles.nameRow}>
                    <ThemedText style={styles.cardName}>{t(`adhkar.sets.${key}`)}</ThemedText>
                    {now ? (
                      <View style={styles.nowBadge}>
                        <ThemedText style={styles.nowText}>{t('adhkar.now')}</ThemedText>
                      </View>
                    ) : null}
                  </View>
                  <ThemedText style={styles.cardHint} numberOfLines={1}>
                    {t(`adhkar.setHints.${key}`)}
                  </ThemedText>
                  {isToday ? (
                    <View style={styles.readRow}>
                      <ThemedText style={styles.readText}>{t(done ? 'adhkar.readAgain' : 'adhkar.read')}</ThemedText>
                      <Ionicons name="chevron-forward" size={14} color={Palette.accent} style={flipInRtl} />
                      {progressText(key) ? (
                        <ThemedText style={styles.amount}>{progressText(key)}</ThemedText>
                      ) : null}
                    </View>
                  ) : null}
                </View>
              </PressableScale>
              <Pressable
                style={styles.tick}
                hitSlop={8}
                onPress={() => toggleSet(key)}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: done }}
                accessibilityLabel={t(`adhkar.sets.${key}`)}
              >
                <View style={[styles.tickBox, done && styles.tickBoxOn]}>
                  {done ? <Ionicons name="checkmark" size={18} color={Palette.background} /> : null}
                </View>
              </Pressable>
            </View>
          );
        })}

        <SelectOption
          multiSelect
          label={t('questionnaire.noneOfThem')}
          description={t('adhkar.noneHint')}
          selected={noneSelected}
          onPress={toggleNone}
        />
        <View style={styles.underSave} />
      </View>
    </QuestionnaireShell>
  );
}

const styles = StyleSheet.create({
  section: { gap: Spacing.sm },
  sectionHeader: { gap: 4, marginBottom: Spacing.xs },
  sectionTitle: { fontFamily: Fonts.bold, fontSize: FontSizes.lg, lineHeight: 26, color: Palette.white },
  sectionSubtitle: { fontFamily: Fonts.regular, fontSize: FontSizes.xs, color: Palette.base400 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Palette.primaryShade1,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: Palette.base700,
  },
  cardNow: { borderColor: Palette.accent },
  cardDone: { borderColor: Palette.primaryShade3 },
  cardMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: Spacing.md, padding: Spacing.md },
  iconCircle: {
    width: 48,
    height: 48,
    borderRadius: BorderRadius.full,
    backgroundColor: Palette.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconCircleNow: { backgroundColor: Palette.accent },
  cardText: { flex: 1, gap: 2 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  cardName: { fontFamily: Fonts.semiBold, fontSize: FontSizes.md, color: Palette.white },
  nowBadge: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: 1,
    borderRadius: BorderRadius.full,
    backgroundColor: Palette.accent,
  },
  nowText: { fontFamily: Fonts.semiBold, fontSize: FontSizes.xs, color: Palette.background },
  cardHint: { fontFamily: Fonts.regular, fontSize: FontSizes.xs, color: Palette.base400 },
  readRow: { flexDirection: 'row', alignItems: 'center', gap: 2, marginTop: 4 },
  amount: { marginStart: 'auto', fontFamily: Fonts.regular, fontSize: FontSizes.xs, color: Palette.base500 },
  underSave: { height: 72 },
  readText: { fontFamily: Fonts.medium, fontSize: FontSizes.sm, color: Palette.accent },
  tick: { paddingHorizontal: Spacing.md, alignSelf: 'stretch', justifyContent: 'center' },
  tickBox: {
    width: 26,
    height: 26,
    borderRadius: BorderRadius.sm,
    borderWidth: 1.5,
    borderColor: Palette.base500,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tickBoxOn: { backgroundColor: Palette.accent, borderColor: Palette.accent },
});
