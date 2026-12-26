import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { useRouter } from 'expo-router';

import { Ionicons } from '@expo/vector-icons';

import { ReflectionConfirmation, SuccessConfirmation } from '@/components/questionnaire/confirmation-screens';
import { QuestionnaireShell } from '@/components/questionnaire/questionnaire-shell';
import { SelectOption } from '@/components/select-option';
import { ThemedText } from '@/components/themed-text';
import { draftToVisit, EMPTY_VISIT, type VisitDraft, VisitPicker } from '@/components/visiting/visit-picker';
import { BorderRadius, Fonts, FontSizes, Palette, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/auth';
import { useLogActivity } from '@/hooks/use-activity-log';
import { useLoggedEntry } from '@/hooks/use-logged-entry';
import { goalStartDay } from '@/lib/goal-start';
import { alertLogNotSaved } from '@/lib/log-error';
import { asVisits, dateKeyOf, type Visit, VISITS_A_DAY_MAX } from '@/lib/visiting';
import type { UserDeedConfig } from '@/types/deed';

type Phase = 'form' | 'success' | 'reflection';

export function VisitingQuestionnaire({
  configId,
  config,
}: Readonly<{ configId: string; config: UserDeedConfig | undefined }>) {
  const { t } = useTranslation();
  const router = useRouter();
  const { mutate: logActivity, isPending } = useLogActivity();
  const { retryRestore, user } = useAuth();

  const [visits, setVisits] = useState<Visit[]>([]);
  const [loaded, setLoaded] = useState<Visit[]>([]);
  const [draft, setDraft] = useState<VisitDraft>(EMPTY_VISIT);
  const [noVisit, setNoVisit] = useState(false);
  const [phase, setPhase] = useState<Phase>('form');
  const [selectedDate, setSelectedDate] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), d.getDate());
  });
  const dateKey = dateKeyOf(selectedDate);

  useLoggedEntry(dateKey, config?.category_id.id, (entry) => {
    const saved = asVisits(entry?.value);
    setLoaded(saved);
    setVisits(saved);
    setDraft(EMPTY_VISIT);
    setNoVisit(!!entry?.value && saved.length === 0);
  });

  const typed = draftToVisit(draft);
  const full = visits.length >= VISITS_A_DAY_MAX;
  // A visit still in the form is saved with the rest, so nobody loses it by skipping "Add".
  const all = typed && !full ? [...visits, typed] : visits;
  const canSubmit = noVisit || all.length > 0;

  function addAnother() {
    if (!typed || full) return;
    setVisits(all);
    setDraft({ ...EMPTY_VISIT, kind: draft.kind });
  }

  function chooseNoVisit() {
    setNoVisit(!noVisit);
  }

  function handleSubmit() {
    if (!canSubmit) return;
    logActivity(
      {
        category_id: config?.category_id.id ?? '',
        user_deed_config_id: configId,
        date: dateKey,
        // `was` lets the server apply only what changed here, so a visit added elsewhere meanwhile is kept.
        value: { visits: noVisit ? [] : all, was: loaded },
      },
      {
        onSuccess: () => {
          if (!user?.has_activity) retryRestore();
          setPhase(noVisit ? 'reflection' : 'success');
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
        <ThemedText style={styles.question}>{t('visiting.log.question')}</ThemedText>
        <ThemedText style={styles.quote}>{t('visiting.quote')}</ThemedText>
      </View>

      {!noVisit && visits.length > 0 ? (
        <View style={styles.list}>
          {visits.map((visit, index) => (
            <View key={`${index}-${visit.title}`} style={[styles.visit, index > 0 && styles.visitBorder]}>
              <View style={styles.visitMain}>
                <ThemedText style={styles.visitName} numberOfLines={1}>
                  {visit.title ?? t(`visiting.kinds.${visit.kind}`)}
                </ThemedText>
                <ThemedText style={styles.muted}>{t(`visiting.kinds.${visit.kind}`)}</ThemedText>
              </View>
              <Pressable
                onPress={() => setVisits(visits.filter((_, i) => i !== index))}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel={t('visiting.log.removeVisit', { name: visit.title ?? '' })}
              >
                <Ionicons name="close" size={18} color={Palette.base400} />
              </Pressable>
            </View>
          ))}
        </View>
      ) : null}

      {noVisit || full ? null : (
        <>
          <VisitPicker value={draft} onChange={setDraft} />
          {typed && visits.length + 1 < VISITS_A_DAY_MAX ? (
            <Pressable style={styles.another} onPress={addAnother} accessibilityRole="button" hitSlop={6}>
              <ThemedText style={styles.anotherText}>{t('visiting.log.addAnother')}</ThemedText>
            </Pressable>
          ) : null}
        </>
      )}
      {full ? <ThemedText style={styles.muted}>{t('visiting.log.full', { count: VISITS_A_DAY_MAX })}</ThemedText> : null}

      <SelectOption multiSelect label={t('visiting.log.noVisit')} selected={noVisit} onPress={chooseNoVisit} />
    </QuestionnaireShell>
  );
}

const styles = StyleSheet.create({
  section: { gap: Spacing.sm },
  question: { fontFamily: Fonts.bold, fontSize: FontSizes.lg, lineHeight: 26, color: Palette.white },
  quote: { fontFamily: Fonts.regular, fontStyle: 'italic', fontSize: FontSizes.sm, color: Palette.base300 },
  muted: { fontFamily: Fonts.regular, fontSize: FontSizes.xs, lineHeight: 16, color: Palette.base400 },
  list: { backgroundColor: Palette.primaryShade1, borderRadius: BorderRadius.xl, paddingHorizontal: Spacing.md },
  visit: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, paddingVertical: Spacing.sm + 2 },
  visitBorder: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: Palette.base700 },
  visitMain: { flex: 1, gap: 2 },
  visitName: { fontFamily: Fonts.medium, fontSize: FontSizes.sm, color: Palette.white },
  another: { alignSelf: 'center', paddingVertical: Spacing.xs },
  anotherText: { fontFamily: Fonts.semiBold, fontSize: FontSizes.sm, color: Palette.primaryShade3 },
});
