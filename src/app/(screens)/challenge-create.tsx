import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Image } from 'expo-image';
import { Stack, useLocalSearchParams, usePreventRemove, useRouter } from 'expo-router';

import { Ionicons } from '@expo/vector-icons';
import { format } from 'date-fns';

import { DayChips, type DayKey } from '@/components/frequency-picker';
import { CATEGORY_IMAGES } from '@/components/goal-config/category-images';
import { HintedScrollView } from '@/components/more-below';
import { DatePickerSheet } from '@/components/questionnaire/date-picker-sheet';
import { SelectOption } from '@/components/select-option';
import { ThemedButton } from '@/components/themed-button';
import { ThemedText } from '@/components/themed-text';
import { BorderRadius, Fonts, FontSizes, Palette, Spacing } from '@/constants/theme';
import { useCalendarPreference } from '@/hooks/use-calendar-preference';
import { useChallenge, useCreateChallenge, useUpdateChallenge } from '@/hooks/use-challenges';
import { useUserDeedConfigs } from '@/hooks/use-deed-configs';
import { getApiError } from '@/lib/api-error';
import { dateOnly } from '@/lib/challenge-display';
import { isChallengeGoal, isCountChallengeGoal, isGoalSetUp } from '@/lib/challenge-goals';
import { flipInRtl } from '@/lib/rtl';
import type { ChallengeFrequency, ChallengeSchedule, LeaderboardMode } from '@/types/challenge';

type Visibility = 'public' | 'approval' | 'private';

const VISIBILITY: Record<Visibility, { label: string; description: string; icon: keyof typeof Ionicons.glyphMap }> = {
  public: { label: 'challengeCreate.publicOption', description: 'challengeCreate.publicOptionDesc', icon: 'globe-outline' },
  approval: {
    label: 'challengeCreate.approvalOption',
    description: 'challengeCreate.approvalOptionDesc',
    icon: 'person-add-outline',
  },
  private: { label: 'challengeCreate.privateOption', description: 'challengeCreate.privateOptionDesc', icon: 'lock-closed-outline' },
};

const LEADERBOARD_MODES: LeaderboardMode[] = ['unranked', 'ranked', 'group'];

// Jumu'ah only happens on Fridays, so the server always schedules it that way.
const FRIDAY_ONLY_KEYS = new Set(['jumaat']);
// The server's limit on a challenge's length.
const MAX_CHALLENGE_DAYS = 90;
const DEFAULT_TIMES = 4;

function tomorrow(): Date {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  d.setHours(0, 0, 0, 0);
  return d;
}

function addDays(date: Date, n: number): Date {
  const d = new Date(date);
  d.setDate(d.getDate() + n);
  return d;
}

// ─── Step indicator ───────────────────────────────────────────────────────────

function StepIndicator({ step }: Readonly<{ step: 1 | 2 }>) {
  const { t } = useTranslation();
  return (
    <View style={styles.stepRow}>
      <View style={styles.stepItem}>
        <View style={[styles.stepDot, step === 1 ? styles.stepDotActive : styles.stepDotDone]}>
          {step > 1 ? (
            <Ionicons name="checkmark" size={13} color={Palette.background} />
          ) : (
            <ThemedText style={styles.stepDotText}>1</ThemedText>
          )}
        </View>
        <ThemedText style={[styles.stepLabel, step === 1 && styles.stepLabelActive]}>
          {t('challengeCreate.step1Label')}
        </ThemedText>
      </View>

      <View style={styles.stepConnector} />

      <View style={styles.stepItem}>
        <View style={[styles.stepDot, step === 2 ? styles.stepDotActive : styles.stepDotInactive]}>
          <ThemedText style={[styles.stepDotText, step === 2 && styles.stepDotTextActive]}>2</ThemedText>
        </View>
        <ThemedText style={[styles.stepLabel, step === 2 && styles.stepLabelActive]}>
          {t('challengeCreate.step2Label')}
        </ThemedText>
      </View>
    </View>
  );
}

// ─── Selector row ─────────────────────────────────────────────────────────────

function SelectorRow({
  label,
  placeholder,
  onPress,
  icon = 'chevron-down',
  hint,
  children,
}: Readonly<{
  label: string;
  placeholder: string;
  onPress?: () => void;
  icon?: string;
  hint?: string;
  children?: ReactNode;
}>) {
  return (
    <View style={styles.field}>
      <ThemedText style={styles.fieldLabel}>{label}</ThemedText>
      <Pressable style={styles.selector} onPress={onPress} disabled={!onPress}>
        {children ?? (
          <ThemedText style={styles.selectorPlaceholder}>{placeholder}</ThemedText>
        )}
        {onPress ? <Ionicons name={icon as never} size={16} color={Palette.base500} /> : null}
      </Pressable>
      {hint ? <ThemedText style={styles.fieldHint}>{hint}</ThemedText> : null}
    </View>
  );
}

function SettingRow({
  icon,
  label,
  value,
  hint,
  onPress,
  last,
}: Readonly<{
  icon: string;
  label: string;
  value: string;
  hint?: string;
  onPress?: () => void;
  last?: boolean;
}>) {
  return (
    <Pressable
      style={({ pressed }) => [styles.settingRow, !last && styles.settingRowBorder, pressed && styles.settingRowPressed]}
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole="button"
    >
      <Ionicons name={icon as never} size={18} color={Palette.primaryShade3} />
      <View style={styles.settingText}>
        <ThemedText style={styles.settingLabel}>{label}</ThemedText>
        {hint ? <ThemedText style={styles.settingHint}>{hint}</ThemedText> : null}
      </View>
      <ThemedText style={styles.settingValue} numberOfLines={2}>{value}</ThemedText>
      {onPress ? <Ionicons name="chevron-forward" size={16} color={Palette.base500} style={flipInRtl} /> : null}
    </Pressable>
  );
}

// ─── Bottom sheet ─────────────────────────────────────────────────────────────

function Sheet({
  visible,
  title,
  onClose,
  footer,
  children,
}: Readonly<{
  visible: boolean;
  title: string;
  onClose: () => void;
  footer?: ReactNode;
  children: ReactNode;
}>) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.overlay} onPress={onClose}>
        <Pressable style={[styles.sheet, { paddingBottom: insets.bottom + Spacing.md }]}>
          <View style={styles.sheetHandle} />
          <View style={styles.sheetHeader}>
            <ThemedText style={styles.sheetTitle}>{title}</ThemedText>
            <Pressable hitSlop={12} onPress={onClose}>
              <Ionicons name="close" size={20} color={Palette.base400} />
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={styles.sheetBody}>{children}</ScrollView>
          {footer ? <View style={styles.sheetCta}>{footer}</View> : null}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

// ─── Screen ───────────────────────────────────────────────────────────────────

export default function ChallengeCreateScreen() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const calendarType = useCalendarPreference();
  const { data: configs = [] } = useUserDeedConfigs();
  const createChallenge = useCreateChallenge();
  const updateChallenge = useUpdateChallenge();
  // Opened with editId from the challenge's menu: same form, prefilled, saved in one step.
  // Opened with repeatId from a finished challenge: a new one, prefilled from the old.
  const { editId, repeatId } = useLocalSearchParams<{ editId?: string; repeatId?: string }>();
  const isEdit = !!editId;
  const { data: source, isError: sourceFailed } = useChallenge(editId ?? repeatId);
  const editing = isEdit ? source : undefined;
  // Dates and schedule are fixed once the challenge has started (the server agrees).
  const datesLocked = isEdit && !!editing?.started;

  const [step, setStep] = useState<1 | 2>(1);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [startDate, setStartDate] = useState<Date | null>(null);
  const [endDate, setEndDate] = useState<Date | null>(null);
  const [visibility, setVisibility] = useState<Visibility>('public');
  const [frequency, setFrequency] = useState<ChallengeFrequency>('daily');
  const [days, setDays] = useState<DayKey[]>([]);
  const [times, setTimes] = useState(DEFAULT_TIMES);
  const [leaderboardMode, setLeaderboardMode] = useState<LeaderboardMode>('unranked');

  const [sheet, setSheet] = useState<'category' | 'visibility' | 'schedule' | 'leaderboard' | null>(null);
  const [startPickerVisible, setStartPickerVisible] = useState(false);
  const [endPickerVisible, setEndPickerVisible] = useState(false);
  const [endDateReset, setEndDateReset] = useState(false);

  const prefilled = useRef(false);
  const [prefillDone, setPrefillDone] = useState(false);
  useEffect(() => {
    if (!source || prefilled.current) return;
    prefilled.current = true;
    setName(source.title);
    setDescription(source.description ?? '');
    setCategoryId(source.deed_category_id?.id ?? null);
    const start = dateOnly(source.start_date);
    const end = dateOnly(source.end_date);
    // A repeat keeps the length but starts today.
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const lengthDays = Math.round((end.getTime() - start.getTime()) / 86_400_000);
    setStartDate(isEdit ? start : today);
    setEndDate(isEdit ? end : addDays(today, lengthDays));
    setVisibility(source.isPrivate ? 'private' : source.requires_approval ? 'approval' : 'public');
    setFrequency(source.schedule?.frequency === 'weekly' ? 'weekly' : 'daily');
    setTimes(source.schedule?.target || DEFAULT_TIMES);
    setDays((source.schedule?.target_days ?? []) as DayKey[]);
    setLeaderboardMode(source.leaderboard_mode ?? 'unranked');
    setPrefillDone(true);
  }, [source, isEdit]);

  // What the form holds, compared with how it opened, tells whether leaving would lose work.
  const signature = JSON.stringify([
    name,
    description,
    categoryId,
    startDate?.getTime() ?? null,
    endDate?.getTime() ?? null,
    visibility,
    frequency,
    days,
    times,
    leaderboardMode,
  ]);
  const [blank] = useState(signature);
  const [opened, setOpened] = useState<string | null>(editId || repeatId ? null : signature);
  if (prefillDone && opened === null) setOpened(signature);
  // The challenge to edit or repeat could not be loaded: the form stays blank, so anything typed is new work.
  if (sourceFailed && !prefillDone && opened === null) setOpened(blank);
  const [leaving, setLeaving] = useState(false);
  const allowLeave = usePreventRemove(!leaving && opened !== null && signature !== opened, ({ repeat }) => {
    Alert.alert(t(isEdit ? 'challengeCreate.leaveEditTitle' : 'challengeCreate.leaveTitle'), t('challengeCreate.leaveMessage'), [
      { text: t('challengeCreate.keepEditing'), style: 'cancel' },
      {
        text: t('challengeCreate.discard'),
        style: 'destructive',
        onPress: () => {
          setLeaving(true);
          repeat();
        },
      },
    ]);
  });

  // You can only challenge others on a goal you track, have a target for, and can log.
  const categories = useMemo(
    () =>
      configs
        .filter((c) => isChallengeGoal(c.category_id.key) && isGoalSetUp(c))
        .map((c) => ({
          id: c.category_id.id,
          key: c.category_id.key,
          label: t(`goals.${c.category_id.key}`, { defaultValue: c.category_id.name }),
          image: CATEGORY_IMAGES[c.category_id.key],
        })),
    [configs, t],
  );
  // When editing, the goal can't change and may no longer be one you track, so it
  // comes from the challenge itself.
  const editingCategory = editing?.deed_category_id
    ? {
        id: editing.deed_category_id.id,
        key: editing.deed_category_id.key,
        label: t(`goals.${editing.deed_category_id.key}`, { defaultValue: editing.deed_category_id.name }),
        image: CATEGORY_IMAGES[editing.deed_category_id.key],
      }
    : null;
  const selectedCategory = isEdit ? editingCategory : (categories.find((c) => c.id === categoryId) ?? null);
  const fridayOnly = selectedCategory != null && FRIDAY_ONLY_KEYS.has(selectedCategory.key);
  const countGoal = selectedCategory != null && isCountChallengeGoal(selectedCategory.key);

  const durationDays = useMemo(() => {
    if (!startDate || !endDate) return null;
    return Math.round((endDate.getTime() - startDate.getTime()) / 86_400_000) + 1;
  }, [startDate, endDate]);
  const timesMax = Math.min(durationDays ?? MAX_CHALLENGE_DAYS, MAX_CHALLENGE_DAYS);
  let scheduleValid = fridayOnly || frequency === 'daily' || days.length > 0;
  // Shorter dates picked after the number bring it down with them.
  const shownTimes = Math.max(1, Math.min(times, timesMax));
  if (countGoal) scheduleValid = timesMax >= 1;
  const schedulePayload: ChallengeSchedule = countGoal
    ? { frequency: 'count', target_days: [], target: shownTimes }
    : { frequency, target_days: frequency === 'weekly' ? days : [] };

  const canContinue =
    name.trim().length > 0 &&
    description.trim().length > 0 &&
    selectedCategory != null &&
    startDate != null &&
    endDate != null &&
    scheduleValid;

  let missingKey: string | null = null;
  if (name.trim().length === 0) missingKey = 'challengeCreate.missingName';
  else if (description.trim().length === 0) missingKey = 'challengeCreate.missingDescription';
  else if (selectedCategory == null) missingKey = 'challengeCreate.missingGoal';
  else if (startDate == null || endDate == null) missingKey = 'challengeCreate.missingDates';
  else if (!scheduleValid) missingKey = countGoal ? 'challengeCreate.missingCount' : 'challengeCreate.missingDays';

  const startPickerMin = useMemo(() => tomorrow(), []);
  const endPickerMin = useMemo(() => (startDate ? addDays(startDate, 1) : tomorrow()), [startDate]);

  function formatDate(date: Date): string {
    return date.toLocaleDateString(i18n.language, { day: 'numeric', month: 'short', year: 'numeric' });
  }

  function dayName(day: DayKey): string {
    const monday = new Date(2024, 0, 8);
    const offset = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'].indexOf(day);
    return new Intl.DateTimeFormat(i18n.language, { weekday: 'short' }).format(addDays(monday, offset));
  }

  function scheduleLabel(): string {
    if (countGoal) return t('challengeCreate.scheduleCount', { count: shownTimes });
    if (fridayOnly) return t('challengeCreate.scheduleFridays');
    if (frequency === 'daily') return t('challengeCreate.scheduleDaily');
    if (days.length === 0) return t('challengeCreate.schedulePickDays');
    return days.map(dayName).join(', ');
  }

  function handleStartSelect(date: Date) {
    setStartDate(date);
    if (endDate && endDate <= date) {
      setEndDate(null);
      setEndDateReset(true);
    }
  }

  function handlePublish() {
    if (!selectedCategory || !startDate || !endDate) return;
    createChallenge.mutate(
      {
        title: name.trim(),
        description: description.trim(),
        deed_category_id: selectedCategory.id,
        start_date: format(startDate, 'yyyy-MM-dd'),
        end_date: format(endDate, 'yyyy-MM-dd'),
        isPrivate: visibility === 'private',
        requires_approval: visibility === 'approval',
        schedule: schedulePayload,
        leaderboard_mode: leaderboardMode,
      },
      {
        onSuccess: (draft) => {
          allowLeave();
          router.replace({
            pathname: '/(screens)/challenge-created',
            params: { id: draft.id, title: draft.title, categoryKey: selectedCategory.key },
          });
        },
      },
    );
  }

  function handleSave() {
    if (!editId || !startDate || !endDate) return;
    updateChallenge.mutate(
      {
        id: editId,
        body: {
          title: name.trim(),
          description: description.trim(),
          isPrivate: visibility === 'private',
          requires_approval: visibility === 'approval',
          leaderboard_mode: leaderboardMode,
          ...(!datesLocked && {
            start_date: format(startDate, 'yyyy-MM-dd'),
            end_date: format(endDate, 'yyyy-MM-dd'),
            schedule: schedulePayload,
          }),
        },
      },
      {
        onSuccess: () => {
          allowLeave();
          router.back();
        },
      },
    );
  }

  // ── Sheets ─────────────────────────────────────────────────────────────────
  const sheets = (
    <>
      <Sheet visible={sheet === 'category'} title={t('challengeCreate.categoryLabel')} onClose={() => setSheet(null)}>
        {categories.length === 0 ? (
          <>
            <ThemedText style={styles.sheetEmpty}>{t('challengeCreate.noTrackedGoals')}</ThemedText>
            <ThemedButton
              label={t('challengeCreate.goToGoals')}
              variant="secondary"
              onPress={() => {
                setSheet(null);
                router.navigate('/(tabs)/goals');
              }}
            />
          </>
        ) : (
          categories.map((cat) => (
            <SelectOption
              key={cat.id}
              label={cat.label}
              icon={cat.image ? <Image source={cat.image} style={styles.catOptionImage} contentFit="cover" /> : undefined}
              selected={categoryId === cat.id}
              onPress={() => {
                setCategoryId(cat.id);
                setSheet(null);
              }}
            />
          ))
        )}
      </Sheet>

      <Sheet
        visible={sheet === 'visibility'}
        title={t('challengeCreate.visibilitySheetTitle')}
        onClose={() => setSheet(null)}
        footer={<ThemedButton label={t('challengeCreate.continueBtn')} onPress={() => setSheet(null)} />}
      >
        {(['public', 'approval', 'private'] as Visibility[]).map((opt) => (
          <SelectOption
            key={opt}
            label={t(VISIBILITY[opt].label)}
            description={t(VISIBILITY[opt].description)}
            icon={
              <Ionicons
                name={VISIBILITY[opt].icon}
                size={18}
                color={visibility === opt ? Palette.primaryShade3 : Palette.base400}
              />
            }
            selected={visibility === opt}
            onPress={() => setVisibility(opt)}
          />
        ))}
      </Sheet>

      <Sheet
        visible={sheet === 'schedule'}
        title={t(countGoal ? 'challengeCreate.scheduleCountTitle' : 'challengeCreate.scheduleSheetTitle')}
        onClose={() => setSheet(null)}
        footer={
          <ThemedButton
            label={t('challengeCreate.continueBtn')}
            onPress={() => setSheet(null)}
            disabled={!scheduleValid}
          />
        }
      >
        {countGoal ? (
          <>
            <View style={styles.stepper}>
              <Pressable
                style={[styles.step, shownTimes <= 1 && styles.stepOff]}
                disabled={shownTimes <= 1}
                onPress={() => setTimes(shownTimes - 1)}
                accessibilityRole="button"
                accessibilityLabel={t('kinship.fewer')}
              >
                <Ionicons name="remove" size={22} color={Palette.white} />
              </Pressable>
              <ThemedText style={styles.stepCount}>{t('challengeCreate.scheduleCount', { count: shownTimes })}</ThemedText>
              <Pressable
                style={[styles.step, shownTimes >= timesMax && styles.stepOff]}
                disabled={shownTimes >= timesMax}
                onPress={() => setTimes(shownTimes + 1)}
                accessibilityRole="button"
                accessibilityLabel={t('kinship.more')}
              >
                <Ionicons name="add" size={22} color={Palette.white} />
              </Pressable>
            </View>
            <ThemedText style={styles.fieldHint}>{t('challengeCreate.scheduleCountHint')}</ThemedText>
          </>
        ) : (
          <>
            <SelectOption
              label={t('challengeCreate.scheduleDaily')}
              description={t('challengeCreate.scheduleDailyDesc')}
              selected={frequency === 'daily'}
              onPress={() => setFrequency('daily')}
            />
            <SelectOption
              label={t('challengeCreate.scheduleWeekly')}
              description={t('challengeCreate.scheduleWeeklyDesc')}
              selected={frequency === 'weekly'}
              onPress={() => setFrequency('weekly')}
            />
            {frequency === 'weekly' ? <DayChips selected={days} onChange={setDays} /> : null}
          </>
        )}
      </Sheet>

      <Sheet
        visible={sheet === 'leaderboard'}
        title={t('challengeCreate.leaderboardSheetTitle')}
        onClose={() => setSheet(null)}
        footer={<ThemedButton label={t('challengeCreate.continueBtn')} onPress={() => setSheet(null)} />}
      >
        {LEADERBOARD_MODES.map((mode) => (
          <SelectOption
            key={mode}
            label={t(`challengeCreate.leaderboard_${mode}`)}
            description={t(`challengeCreate.leaderboard_${mode}Desc`)}
            selected={leaderboardMode === mode}
            onPress={() => setLeaderboardMode(mode)}
          />
        ))}
      </Sheet>

      <DatePickerSheet
        visible={startPickerVisible}
        onClose={() => setStartPickerVisible(false)}
        selectedDate={startDate ?? startPickerMin}
        onSelect={handleStartSelect}
        calendarType={calendarType}
        minDate={startPickerMin}
      />
      <DatePickerSheet
        visible={endPickerVisible}
        onClose={() => setEndPickerVisible(false)}
        selectedDate={endDate ?? endPickerMin}
        onSelect={setEndDate}
        calendarType={calendarType}
        minDate={endPickerMin}
      />
    </>
  );

  // ── Step 2: Review ─────────────────────────────────────────────────────────
  if (step === 2) {
    const rows = [
      { label: t('challengeCreate.reviewStartDateLabel'), value: startDate ? formatDate(startDate) : '—' },
      { label: t('challengeCreate.reviewEndDateLabel'), value: endDate ? formatDate(endDate) : '—' },
      {
        label: t('challengeCreate.reviewDurationLabel'),
        value: durationDays == null ? '—' : `${durationDays} ${t('challengeDetail.days')}`,
      },
      { label: t('challengeCreate.reviewScheduleLabel'), value: scheduleLabel() },
      {
        label: t('challengeCreate.reviewVisibilityLabel'),
        value: t(VISIBILITY[visibility].label),
      },
      { label: t('challengeCreate.reviewLeaderboardLabel'), value: t(`challengeCreate.leaderboard_${leaderboardMode}`) },
    ];

    return (
      <>
        <Stack.Screen options={{ title: t('challengeCreate.title') }} />

        <HintedScrollView
          style={styles.scroll}
          contentContainerStyle={[styles.content, { paddingBottom: Spacing.xl }]}
          showsVerticalScrollIndicator={false}
        >
          <StepIndicator step={2} />

          <View style={styles.reviewHead}>
            {selectedCategory?.image ? (
              <Image source={selectedCategory.image} style={styles.reviewImage} contentFit="cover" />
            ) : (
              <View style={[styles.reviewImage, styles.reviewImagePlaceholder]}>
                <Ionicons name="trophy-outline" size={24} color={Palette.base600} />
              </View>
            )}
            <View style={styles.reviewHeadText}>
              <ThemedText style={styles.reviewName}>{name.trim()}</ThemedText>
              <ThemedText style={styles.reviewGoal}>{selectedCategory?.label ?? '—'}</ThemedText>
            </View>
          </View>

          <ThemedText style={styles.reviewDescription}>{description.trim()}</ThemedText>

          <View style={styles.group}>
            {rows.map(({ label, value }, i) => (
              <View key={label} style={[styles.settingRow, i < rows.length - 1 && styles.settingRowBorder]}>
                <ThemedText style={styles.reviewRowLabel}>{label}</ThemedText>
                <ThemedText style={styles.reviewRowValue}>{value}</ThemedText>
              </View>
            ))}
          </View>

          <ThemedText style={styles.completionNote}>
            {t(countGoal ? 'challengeCreate.completionNoteCount' : 'challengeCreate.completionNote')}
          </ThemedText>
        </HintedScrollView>

        <View style={[styles.ctaContainer, { paddingBottom: insets.bottom + Spacing.md }]}>
          {createChallenge.isError ? (
            <ThemedText style={styles.errorText}>{t(getApiError(createChallenge.error))}</ThemedText>
          ) : null}
          <ThemedButton
            label={t('challengeCreate.publishBtn')}
            onPress={handlePublish}
            disabled={createChallenge.isPending}
          />
          <Pressable onPress={() => setStep(1)} hitSlop={8} style={styles.editLink} disabled={createChallenge.isPending}>
            <ThemedText style={styles.editLinkText}>{t('challengeCreate.editDetailsBtn')}</ThemedText>
          </Pressable>
        </View>
      </>
    );
  }

  // ── Step 1: Details ────────────────────────────────────────────────────────
  const lockedHint = datesLocked ? t('challengeEdit.datesLockedHint') : undefined;
  return (
    <>
      <Stack.Screen options={{ title: t(isEdit ? 'challengeEdit.title' : 'challengeCreate.title') }} />
      {sheets}

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 96 }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {isEdit ? null : <StepIndicator step={1} />}

        <View style={styles.field}>
          <ThemedText style={styles.fieldLabel}>{t('challengeCreate.nameLabel')}</ThemedText>
          <TextInput
            style={styles.input}
            value={name}
            onChangeText={setName}
            placeholder={t('challengeCreate.namePlaceholder')}
            placeholderTextColor={Palette.base500}
          />
        </View>

        <View style={styles.field}>
          <ThemedText style={styles.fieldLabel}>{t('challengeCreate.descriptionLabel')}</ThemedText>
          <TextInput
            style={[styles.input, styles.inputMultiline]}
            value={description}
            onChangeText={setDescription}
            placeholder={t('challengeCreate.descriptionPlaceholder')}
            placeholderTextColor={Palette.base500}
            multiline
            numberOfLines={4}
            textAlignVertical="top"
          />
        </View>

        <SelectorRow
          label={t('challengeCreate.categoryLabel')}
          placeholder={t('challengeCreate.selectCategory')}
          onPress={isEdit ? undefined : () => setSheet('category')}
          hint={isEdit ? t('challengeEdit.goalLockedHint') : undefined}
        >
          {selectedCategory ? (
            <>
              {selectedCategory.image ? (
                <Image source={selectedCategory.image} style={styles.selectorThumb} contentFit="cover" />
              ) : null}
              <ThemedText style={styles.selectorValue}>{selectedCategory.label}</ThemedText>
            </>
          ) : null}
        </SelectorRow>

        <View style={styles.pair}>
          <View style={styles.pairItem}>
            <SelectorRow
              label={t('challengeCreate.startDateLabel')}
              placeholder={t('challengeCreate.selectDate')}
              onPress={datesLocked ? undefined : () => setStartPickerVisible(true)}
              icon="calendar-outline"
            >
              {startDate ? <ThemedText style={styles.selectorValue}>{formatDate(startDate)}</ThemedText> : null}
            </SelectorRow>
          </View>
          <View style={styles.pairItem}>
            <SelectorRow
              label={t('challengeCreate.endDateLabel')}
              placeholder={t('challengeCreate.selectDate')}
              onPress={
                datesLocked
                  ? undefined
                  : () => {
                      setEndPickerVisible(true);
                      setEndDateReset(false);
                    }
              }
              icon="calendar-outline"
            >
              {endDate ? <ThemedText style={styles.selectorValue}>{formatDate(endDate)}</ThemedText> : null}
            </SelectorRow>
          </View>
        </View>
        {endDateReset && !endDate ? (
          <ThemedText style={styles.fieldHint}>{t('challengeCreate.endDateResetHint')}</ThemedText>
        ) : null}

        <View style={styles.group}>
          <SettingRow
            icon="repeat-outline"
            label={t('challengeCreate.scheduleLabel')}
            value={scheduleLabel()}
            hint={fridayOnly ? t('challengeCreate.scheduleFridaysHint') : lockedHint}
            onPress={fridayOnly || datesLocked ? undefined : () => setSheet('schedule')}
          />
          <SettingRow
            icon={VISIBILITY[visibility].icon}
            label={t('challengeCreate.visibilityLabel')}
            value={t(VISIBILITY[visibility].label)}
            onPress={() => setSheet('visibility')}
          />
          <SettingRow
            icon="podium-outline"
            label={t('challengeCreate.leaderboardLabel')}
            value={t(`challengeCreate.leaderboard_${leaderboardMode}`)}
            onPress={() => setSheet('leaderboard')}
            last
          />
        </View>
      </ScrollView>

      <View style={[styles.ctaContainer, { paddingBottom: insets.bottom + Spacing.md }]}>
        {isEdit && updateChallenge.isError ? (
          <ThemedText style={styles.errorText}>{t(getApiError(updateChallenge.error))}</ThemedText>
        ) : null}
        {missingKey ? <ThemedText style={styles.missingHint}>{t(missingKey as never)}</ThemedText> : null}
        {isEdit ? (
          <ThemedButton
            label={t('challengeEdit.saveBtn')}
            onPress={handleSave}
            disabled={!canContinue || !editing || updateChallenge.isPending}
          />
        ) : (
          <ThemedButton label={t('challengeCreate.continueBtn')} onPress={() => setStep(2)} disabled={!canContinue} />
        )}
      </View>
    </>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  content: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    gap: Spacing.md,
  },

  // ── Steps ──
  stepRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.sm,
  },
  stepItem: {
    alignItems: 'center',
    gap: Spacing.xs,
  },
  stepDot: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepDotActive: {
    backgroundColor: Palette.primaryShade3,
  },
  stepDotDone: {
    backgroundColor: Palette.primaryShade3,
  },
  stepDotInactive: {
    backgroundColor: Palette.primaryShade1,
    borderWidth: 1,
    borderColor: Palette.base600,
  },
  stepDotText: {
    fontFamily: Fonts.bold,
    fontSize: FontSizes.sm,
    color: Palette.background,
  },
  stepDotTextActive: {
    color: Palette.background,
  },
  stepLabel: {
    fontFamily: Fonts.medium,
    fontSize: FontSizes.xs,
    color: Palette.base500,
    textAlign: 'center',
    maxWidth: 80,
  },
  stepLabelActive: {
    color: Palette.white,
    fontFamily: Fonts.semiBold,
  },
  stepConnector: {
    flex: 1,
    height: 1,
    backgroundColor: Palette.base700,
    marginBottom: Spacing.lg + 2,
    marginHorizontal: Spacing.sm,
  },

  // ── Fields ──
  field: { gap: Spacing.xs },
  pair: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  pairItem: { flex: 1 },
  group: {
    borderRadius: BorderRadius.lg,
    backgroundColor: Palette.primaryShade1,
    paddingHorizontal: Spacing.md,
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingVertical: Spacing.md,
  },
  settingRowBorder: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Palette.base700,
  },
  settingRowPressed: { opacity: 0.7 },
  settingText: {
    flex: 1,
    gap: 2,
  },
  settingLabel: {
    fontFamily: Fonts.medium,
    fontSize: FontSizes.sm,
    color: Palette.white,
  },
  settingHint: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.xs,
    color: Palette.base400,
  },
  settingValue: {
    flexShrink: 1,
    maxWidth: '50%',
    fontFamily: Fonts.regular,
    fontSize: FontSizes.sm,
    color: Palette.base400,
    textAlign: 'right',
  },
  fieldLabel: {
    fontFamily: Fonts.medium,
    fontSize: FontSizes.sm,
    color: Palette.base300,
  },
  missingHint: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.sm,
    color: Palette.base400,
    textAlign: 'center',
    marginBottom: Spacing.sm,
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Palette.primaryShade1,
    borderRadius: BorderRadius.lg,
    padding: Spacing.sm,
  },
  step: {
    width: 44,
    height: 44,
    borderRadius: BorderRadius.full,
    backgroundColor: Palette.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepOff: { opacity: 0.35 },
  stepCount: { fontFamily: Fonts.semiBold, fontSize: FontSizes.md, color: Palette.white },
  fieldHint: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.xs,
    color: '#F59E0B',
  },
  input: {
    backgroundColor: Palette.primaryShade1,
    borderRadius: BorderRadius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm + 2,
    fontFamily: Fonts.regular,
    fontSize: FontSizes.sm,
    color: Palette.white,
    borderWidth: 1,
    borderColor: Palette.base700,
  },
  inputMultiline: {
    minHeight: 90,
    paddingTop: Spacing.sm + 2,
  },

  // ── Selector ──
  selector: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Palette.primaryShade1,
    borderRadius: BorderRadius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm + 2,
    borderWidth: 1,
    borderColor: Palette.base700,
  },
  selectorPlaceholder: {
    flex: 1,
    fontFamily: Fonts.regular,
    fontSize: FontSizes.sm,
    color: Palette.base500,
  },
  selectorValue: {
    flex: 1,
    fontFamily: Fonts.medium,
    fontSize: FontSizes.sm,
    color: Palette.white,
  },
  selectorThumb: {
    width: 22,
    height: 22,
    borderRadius: BorderRadius.sm,
  },

  // ── Bottom sheets ──
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.6)',
  },
  sheet: {
    backgroundColor: Palette.primaryShade1,
    borderTopLeftRadius: BorderRadius.xl,
    borderTopRightRadius: BorderRadius.xl,
    paddingTop: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    gap: Spacing.sm,
    maxHeight: '85%',
  },
  sheetHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: Palette.base600,
    alignSelf: 'center',
    marginBottom: Spacing.sm,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: Spacing.sm,
  },
  sheetTitle: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.md,
    color: Palette.white,
  },
  sheetBody: {
    gap: Spacing.sm,
  },
  sheetEmpty: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.sm,
    color: Palette.base400,
    paddingVertical: Spacing.md,
  },
  sheetCta: {
    marginTop: Spacing.sm,
  },
  catOptionImage: {
    width: 36,
    height: 36,
    borderRadius: BorderRadius.sm,
  },

  // ── Review (step 2) ──
  reviewHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    marginTop: Spacing.sm,
  },
  reviewImage: {
    width: 56,
    height: 56,
    borderRadius: 28,
  },
  reviewImagePlaceholder: {
    backgroundColor: Palette.primaryShade1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  reviewHeadText: {
    flex: 1,
    gap: 2,
  },
  reviewName: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.lg,
    color: Palette.white,
  },
  reviewGoal: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.sm,
    color: Palette.base400,
  },
  reviewDescription: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.sm,
    lineHeight: 21,
    color: Palette.base300,
  },
  reviewRowLabel: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.sm,
    color: Palette.base400,
  },
  reviewRowValue: {
    flex: 1,
    fontFamily: Fonts.medium,
    fontSize: FontSizes.sm,
    color: Palette.white,
    textAlign: 'right',
  },
  completionNote: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.xs,
    color: Palette.base400,
    textAlign: 'center',
  },

  // ── CTA ──
  ctaContainer: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    gap: Spacing.sm,
    backgroundColor: Palette.background,
    borderTopWidth: 1,
    borderTopColor: Palette.primaryShade1,
  },
  errorText: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.sm,
    color: '#EF4444',
    textAlign: 'center',
  },
  editLink: {
    alignItems: 'center',
    paddingBottom: Spacing.xs,
  },
  editLinkText: {
    fontFamily: Fonts.medium,
    fontSize: FontSizes.sm,
    color: Palette.base400,
  },
});
