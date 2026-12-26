import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Stack, useLocalSearchParams, useRouter } from 'expo-router';

import { Ionicons } from '@expo/vector-icons';

import { DatePickerSheet } from '@/components/questionnaire/date-picker-sheet';
import { ThemedButton } from '@/components/themed-button';
import { ThemedText } from '@/components/themed-text';
import { draftToVisit, EMPTY_VISIT, type VisitDraft, VisitPicker } from '@/components/visiting/visit-picker';
import { BorderRadius, Fonts, FontSizes, Palette, Spacing } from '@/constants/theme';
import { useCalendarPreference } from '@/hooks/use-calendar-preference';
import { useRemoveVisitPlan, useSaveVisitPlan, useVisitPlans } from '@/hooks/use-visiting';
import { alertChangeNotSaved } from '@/lib/log-error';
import { dateKeyOf, dateOfKey } from '@/lib/visiting';

const IOS_HEADER = 44;
const AHEAD_DAYS = 366;

function today() {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

export default function VisitPlanScreen() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const calendarType = useCalendarPreference();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { data: plans = [] } = useVisitPlans();
  const saveMutation = useSaveVisitPlan();
  const removeMutation = useRemoveVisitPlan();

  const existing = id ? plans.find((p) => p.id === id) : undefined;
  const [draft, setDraft] = useState<VisitDraft>(() =>
    existing
      ? { kind: existing.kind, contact_id: existing.contact_id, place_id: existing.place_id, title: existing.title }
      : EMPTY_VISIT,
  );
  // A plan whose day has passed starts again from today: the server takes no day behind it.
  const [date, setDate] = useState(() => (existing && !existing.overdue ? dateOfKey(existing.date) : today()));
  const [pickerVisible, setPickerVisible] = useState(false);

  const visit = draftToVisit(draft);
  const lastDay = new Date(today().getTime());
  lastDay.setDate(lastDay.getDate() + AHEAD_DAYS);

  function save() {
    if (!visit) return;
    saveMutation.mutate(
      {
        id: existing?.id,
        kind: visit.kind,
        contact_id: visit.contact_id,
        place_id: visit.place_id,
        title: visit.contact_id || visit.place_id ? null : visit.title,
        date: dateKeyOf(date),
      },
      { onSuccess: () => router.back(), onError: alertChangeNotSaved },
    );
  }

  function askRemove() {
    if (!existing) return;
    Alert.alert(t('visiting.plans.removeAsk', { name: existing.title }), undefined, [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('kinship.remove'),
        style: 'destructive',
        onPress: () => removeMutation.mutate(existing.id, { onSuccess: () => router.back(), onError: alertChangeNotSaved }),
      },
    ]);
  }

  return (
    <>
      <Stack.Screen options={{ title: t(existing ? 'visiting.plans.edit' : 'visiting.plans.add') }} />
      <KeyboardAvoidingView
        style={styles.root}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={insets.top + IOS_HEADER}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          showsVerticalScrollIndicator={false}
        >
          <VisitPicker value={draft} onChange={setDraft} />

          <ThemedText style={styles.label}>{t('visiting.plans.when')}</ThemedText>
          <Pressable style={styles.when} onPress={() => setPickerVisible(true)} accessibilityRole="button">
            <ThemedText style={styles.whenText}>
              {date.toLocaleDateString(i18n.language, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}
            </ThemedText>
            <Ionicons name="calendar-outline" size={18} color={Palette.base400} />
          </Pressable>

          {existing ? (
            <ThemedButton
              label={t('visiting.plans.remove')}
              variant="ghost"
              onPress={askRemove}
              loading={removeMutation.isPending}
            />
          ) : null}
        </ScrollView>
        <View style={[styles.footer, { paddingBottom: insets.bottom + Spacing.md }]}>
          <ThemedButton
            label={t(existing ? 'adhkar.own.save' : 'visiting.plans.addToPlan')}
            onPress={save}
            disabled={!visit}
            loading={saveMutation.isPending}
            fullWidth
          />
        </View>
      </KeyboardAvoidingView>
      <DatePickerSheet
        visible={pickerVisible}
        onClose={() => setPickerVisible(false)}
        selectedDate={date}
        onSelect={setDate}
        calendarType={calendarType}
        minDate={today()}
        maxDate={lastDay}
      />
    </>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Palette.background },
  content: { padding: Spacing.lg, gap: Spacing.md },
  label: {
    fontFamily: Fonts.medium,
    fontSize: FontSizes.xs,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    color: Palette.base400,
  },
  when: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Palette.primaryShade1,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
  },
  whenText: { fontFamily: Fonts.semiBold, fontSize: FontSizes.sm, color: Palette.white },
  footer: { paddingHorizontal: Spacing.lg, paddingTop: Spacing.md, backgroundColor: Palette.background },
});
