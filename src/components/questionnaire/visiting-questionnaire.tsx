import { useRef, useState } from 'react';
import { Alert, I18nManager, Pressable, ScrollView, type ScrollViewInstance, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { useRouter } from 'expo-router';

import { Ionicons } from '@expo/vector-icons';
import { useQueryClient } from '@tanstack/react-query';

import { ReflectionConfirmation, SuccessConfirmation } from '@/components/questionnaire/confirmation-screens';
import { QuestionnaireShell } from '@/components/questionnaire/questionnaire-shell';
import { SelectOption } from '@/components/select-option';
import { ThemedText } from '@/components/themed-text';
import { draftToVisit, EMPTY_VISIT, type VisitDraft, VisitPicker } from '@/components/visiting/visit-picker';
import { BorderRadius, Fonts, FontSizes, Palette, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/auth';
import { useLogActivity } from '@/hooks/use-activity-log';
import { useLoggedEntry } from '@/hooks/use-logged-entry';
import { useVisitPlanDone, useVisitPlans, type VisitPlan } from '@/hooks/use-visiting';
import { goalStartDay } from '@/lib/goal-start';
import { alertLogNotSaved } from '@/lib/log-error';
import { asVisits, dateKeyOf, dateOfKey, type Visit, visitKey, VISITS_A_DAY_MAX } from '@/lib/visiting';
import type { UserDeedConfig } from '@/types/deed';

type Phase = 'form' | 'success' | 'reflection';

export function VisitingQuestionnaire({
  configId,
  config,
}: Readonly<{ configId: string; config: UserDeedConfig | undefined }>) {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { data: plans = [] } = useVisitPlans();
  const planDone = useVisitPlanDone();
  const { mutate: logActivity, isPending } = useLogActivity();
  const { retryRestore, user } = useAuth();

  const strip = useRef<ScrollViewInstance>(null);
  const stripDay = useRef('');
  const [visits, setVisits] = useState<Visit[]>([]);
  const [loaded, setLoaded] = useState<Visit[]>([]);
  const [draft, setDraft] = useState<VisitDraft>(EMPTY_VISIT);
  const [noVisit, setNoVisit] = useState(false);
  const [listOpen, setListOpen] = useState(false);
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

  const taken = new Set(visits.map(visitKey));
  const inForm = draftToVisit(draft);
  // A person or place counts once a day.
  const typed = inForm && !taken.has(visitKey(inForm)) ? inForm : null;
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

  // A visit made before its planned day: whether it counts for the plan is the user's call.
  function askEarly(early: VisitPlan[], then: () => void) {
    const [plan, ...rest] = early;
    if (!plan) return then();
    const date = dateOfKey(plan.date).toLocaleDateString(i18n.language, {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    });
    Alert.alert(t('visiting.plans.earlyAsk', { name: plan.title, date }), t('visiting.plans.earlyHint'), [
      { text: t('visiting.plans.earlyNo'), style: 'cancel', onPress: () => askEarly(rest, then) },
      {
        text: t('visiting.plans.earlyYes'),
        onPress: () => {
          planDone.mutate({ id: plan.id, date: dateKey }, { onError: alertLogNotSaved });
          askEarly(rest, then);
        },
      },
    ]);
  }

  function handleSubmit() {
    if (!canSubmit) return;
    const before = new Set(loaded.map(visitKey));
    const added = new Set(noVisit ? [] : all.map(visitKey).filter((key) => !before.has(key)));
    const early = plans.filter((plan) => plan.date > dateKey && added.has(visitKey(plan)));
    logActivity(
      {
        category_id: config?.category_id.id ?? '',
        user_deed_config_id: configId,
        date: dateKey,
        // `was` lets the server apply only what changed here, so a visit added elsewhere meanwhile is kept.
        value: { visits: noVisit ? [] : all, was: loaded },
      },
      {
        onSuccess: ({ queued }) => {
          if (!user?.has_activity) retryRestore();
          // The server closes the plans this day's visits fulfil.
          queryClient.invalidateQueries({ queryKey: ['visiting', 'plans'] });
          askEarly(queued ? [] : early, () => setPhase(noVisit ? 'reflection' : 'success'));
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
        <Pressable
          style={styles.dayList}
          onPress={() => {
            stripDay.current = '';
            setListOpen(!listOpen);
          }}
          accessibilityRole="button"
          accessibilityState={{ expanded: listOpen }}
        >
          <ThemedText style={styles.dayListLabel}>{t('visiting.log.dayList')}</ThemedText>
          <ThemedText style={styles.dayListCount}>{visits.length}</ThemedText>
          <Ionicons name={listOpen ? 'chevron-up' : 'chevron-down'} size={16} color={Palette.base400} />
        </Pressable>
      ) : null}

      {!noVisit && listOpen && visits.length > 0 ? (
        <ScrollView
          ref={strip}
          horizontal
          // In a right-to-left layout the row would open on its last chips, so each day starts it at its first.
          onContentSizeChange={() => {
            if (!I18nManager.isRTL || stripDay.current === dateKey) return;
            stripDay.current = dateKey;
            strip.current?.scrollToEnd({ animated: false });
          }}
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          style={styles.strip}
          contentContainerStyle={styles.stripContent}
        >
          {visits.map((visit, index) => (
            <View key={visitKey(visit)} style={styles.visit}>
              <ThemedText style={styles.visitName} numberOfLines={1}>
                {visit.title ?? t(`visiting.kinds.${visit.kind}`)}
              </ThemedText>
              <Pressable
                onPress={() => setVisits(visits.filter((_, i) => i !== index))}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel={t('visiting.log.removeVisit', { name: visit.title ?? '' })}
              >
                <Ionicons name="close" size={16} color={Palette.base300} />
              </Pressable>
            </View>
          ))}
        </ScrollView>
      ) : null}

      {noVisit || full ? null : (
        <>
          <VisitPicker value={draft} onChange={setDraft} taken={taken} />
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
  strip: { flexGrow: 0, marginHorizontal: -Spacing.lg },
  stripContent: { gap: Spacing.sm, paddingHorizontal: Spacing.lg },
  visit: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    maxWidth: 220,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.full,
    backgroundColor: Palette.primary,
  },
  visitName: { flexShrink: 1, fontFamily: Fonts.medium, fontSize: FontSizes.sm, color: Palette.white },
  dayList: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm + 2,
    borderRadius: BorderRadius.lg,
    backgroundColor: Palette.primaryShade1,
  },
  dayListLabel: { flex: 1, fontFamily: Fonts.medium, fontSize: FontSizes.sm, color: Palette.white },
  dayListCount: { fontFamily: Fonts.semiBold, fontSize: FontSizes.sm, color: Palette.primaryShade3 },
  another: { alignSelf: 'center', paddingVertical: Spacing.xs },
  anotherText: { fontFamily: Fonts.semiBold, fontSize: FontSizes.sm, color: Palette.primaryShade3 },
});
