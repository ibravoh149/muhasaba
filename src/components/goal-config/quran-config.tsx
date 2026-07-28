import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Stack, useRouter } from 'expo-router';

import { Ionicons } from '@expo/vector-icons';

import { DayKey, DAYS, FrequencyPicker } from '@/components/frequency-picker';
import { SelectOption } from '@/components/select-option';
import { ThemedButton } from '@/components/themed-button';
import { ThemedText } from '@/components/themed-text';
import { BorderRadius, Fonts, FontSizes, Palette, Spacing } from '@/constants/theme';
import { useUpdateDeedCategory } from '@/hooks/use-deed-configs';
import { DeedFrequency } from '@/types/deed';

import { GoalConfigShell } from './goal-config-shell';
import { SuccessModal } from './success-modal';

type Phase = 'select-type' | 'pages' | 'time';

const PAGE_PRESETS = ['0-2', '2-4', '4-6', '6-8'] as const;
const TIME_PRESETS = [5, 10, 15, 20] as const;

type PickerInitial = { preset: string | number | null; custom: number; isCustom: boolean };
type DerivedInitial = {
  phase: Phase;
  selectedType: 'pages' | 'time' | null;
  frequency: DeedFrequency;
  targetDays: DayKey[];
  pages: PickerInitial;
  time: PickerInitial;
};

const BLANK_PICKER: PickerInitial = { preset: null, custom: 0, isCustom: false };

function deriveFrequency(config?: Record<string, unknown>): DeedFrequency {
  return config?.frequency === DeedFrequency.Weekly ? DeedFrequency.Weekly : DeedFrequency.Daily;
}

function deriveTargetDays(config?: Record<string, unknown>): DayKey[] {
  const raw = config?.target_days;
  if (!Array.isArray(raw)) return [];
  return raw.filter((d): d is DayKey => (DAYS as readonly string[]).includes(d as string));
}

function deriveSelectedType(unit: string | undefined): 'pages' | 'time' | null {
  if (unit === 'pages') return 'pages';
  if (unit === 'minutes') return 'time';
  return null;
}

function derivePagesPicker(target: unknown): PickerInitial {
  const isPreset = PAGE_PRESETS.includes(target as (typeof PAGE_PRESETS)[number]);
  if (isPreset) return { preset: target as string, custom: 0, isCustom: false };
  if (typeof target === 'number') return { preset: null, custom: target, isCustom: true };
  return BLANK_PICKER;
}

function deriveTimePicker(target: unknown): PickerInitial {
  const isPreset = typeof target === 'number' && (TIME_PRESETS as readonly number[]).includes(target);
  if (isPreset) return { preset: target as number, custom: 0, isCustom: false };
  if (typeof target === 'number') return { preset: null, custom: target, isCustom: true };
  return BLANK_PICKER;
}

function buildConfigSummary(
  config: Record<string, unknown>,
  t: (key: string, opts?: Record<string, unknown>) => string,
  language: string,
): string | null {
  const unit = config.unit;
  const target = config.target;
  if (typeof unit !== 'string' || target == null) return null;

  const count = typeof target === 'number' ? target : String(target);
  const targetLabel =
    unit === 'pages'
      ? t('goalConfig.quran.pages', { count })
      : t('goalConfig.quran.mins', { count });

  const rawDays = config.target_days;
  if (config.frequency === DeedFrequency.Weekly && Array.isArray(rawDays) && rawDays.length > 0) {
    const dayLabels = rawDays.map((d) => {
      const idx = DAYS.indexOf(d as DayKey);
      const ref = idx === -1 ? -1 : idx;
      if (ref === -1) return String(d).slice(0, 2).toUpperCase();
      return new Intl.DateTimeFormat(language, { weekday: 'short' })
        .format(new Date(2024, 0, 8 + ref))
        .slice(0, 2)
        .toUpperCase();
    });
    return `${targetLabel} · ${dayLabels.join(', ')}`;
  }

  return targetLabel;
}

function deriveInitial(existingConfig?: Record<string, unknown>): DerivedInitial {
  const rawUnit = existingConfig?.unit;
  const unit = typeof rawUnit === 'string' ? rawUnit : undefined;
  const target = existingConfig?.target;
  const base = {
    phase: 'select-type' as Phase,
    selectedType: deriveSelectedType(unit),
    frequency: deriveFrequency(existingConfig),
    targetDays: deriveTargetDays(existingConfig),
  };
  if (unit === 'pages') return { ...base, pages: derivePagesPicker(target), time: BLANK_PICKER };
  if (unit === 'minutes') return { ...base, pages: BLANK_PICKER, time: deriveTimePicker(target) };
  return { ...base, pages: BLANK_PICKER, time: BLANK_PICKER };
}

// ─── Stepper ────────────────────────────────────────────────────────────────

function Stepper({
  value,
  label,
  onChange,
}: Readonly<{ value: number; label: string; onChange: (n: number) => void }>) {
  return (
    <View style={styles.stepperRow}>
      <Pressable style={styles.stepperBtn} onPress={() => onChange(Math.max(0, value - 1))} hitSlop={8}>
        <ThemedText style={styles.stepperSymbol}>−</ThemedText>
      </Pressable>
      <ThemedText style={styles.stepperValue}>{label}</ThemedText>
      <Pressable style={styles.stepperBtn} onPress={() => onChange(value + 1)} hitSlop={8}>
        <ThemedText style={styles.stepperSymbol}>+</ThemedText>
      </Pressable>
    </View>
  );
}

// ─── Phase 1: type selection ─────────────────────────────────────────────────

function QuranTypeSelect({
  categoryKey,
  initialSelectedType,
  existingConfig,
  onContinue,
}: Readonly<{
  categoryKey: 'quran';
  initialSelectedType: 'pages' | 'time' | null;
  existingConfig?: Record<string, unknown>;
  onContinue: (phase: 'pages' | 'time') => void;
}>) {
  const { t, i18n } = useTranslation();
  const [selectedType, setSelectedType] = useState<'pages' | 'time' | null>(initialSelectedType);

  const summary = existingConfig ? buildConfigSummary(existingConfig, t, i18n.language) : null;

  return (
    <GoalConfigShell
      categoryKey={categoryKey}
      footer={
        <ThemedButton
          label={t('onboarding.continue')}
          onPress={() => onContinue(selectedType!)}
          disabled={selectedType === null}
          fullWidth
        />
      }
    >
      <View style={styles.goalHeader}>
        <ThemedText style={styles.goalTitle}>{t('goalConfig.quran.goalTitle')}</ThemedText>
        <ThemedText style={styles.goalSubtitle}>{t('goalConfig.quran.goalSubtitle')}</ThemedText>
      </View>

      <View style={styles.typeList}>
        <SelectOption
          label={t('goalConfig.quran.byPages')}
          description={
            existingConfig?.unit === 'pages' && summary
              ? summary
              : t('goalConfig.quran.byPagesDesc')
          }
          selected={selectedType === 'pages'}
          onPress={() => setSelectedType('pages')}
          icon={<Ionicons name="book-outline" size={20} color={Palette.white} />}
        />
        <SelectOption
          label={t('goalConfig.quran.byTime')}
          description={
            existingConfig?.unit === 'minutes' && summary
              ? summary
              : t('goalConfig.quran.byTimeDesc')
          }
          selected={selectedType === 'time'}
          onPress={() => setSelectedType('time')}
          icon={<Ionicons name="time-outline" size={20} color={Palette.white} />}
        />
      </View>
    </GoalConfigShell>
  );
}

// ─── Phase 2: target picker (shared for pages and time) ──────────────────────

function buildTargetPayload(
  mode: 'pages' | 'time',
  preset: string | number | null,
  custom: number,
  isCustom: boolean,
): { target: number | string; target_format: 'fixed' | 'range'; unit: 'pages' | 'minutes' } {
  if (isCustom) {
    return { target: custom, target_format: 'fixed', unit: mode === 'pages' ? 'pages' : 'minutes' };
  }
  if (mode === 'pages') {
    return { target: preset as string, target_format: 'range', unit: 'pages' };
  }
  return { target: preset as number, target_format: 'fixed', unit: 'minutes' };
}

function QuranTargetPicker({
  configId,
  mode,
  initial,
  initialFrequency,
  initialTargetDays,
  onSuccess,
}: Readonly<{
  configId: string;
  mode: 'pages' | 'time';
  initial: PickerInitial;
  initialFrequency: DeedFrequency;
  initialTargetDays: DayKey[];
  onSuccess: () => void;
}>) {
  const { t } = useTranslation();
  const updateMutation = useUpdateDeedCategory();

  const [preset, setPreset] = useState<string | number | null>(initial.preset);
  const [custom, setCustom] = useState(initial.custom);
  const [isCustom, setIsCustom] = useState(initial.isCustom);
  const [frequency, setFrequency] = useState<DeedFrequency>(initialFrequency);
  const [targetDays, setTargetDays] = useState<DayKey[]>(initialTargetDays);

  const isPages = mode === 'pages';
  const hasTarget = preset !== null || (isCustom && custom > 0);
  const hasDays = frequency === DeedFrequency.Daily || targetDays.length > 0;
  const canSubmit = hasTarget && hasDays;

  function selectPreset(value: string | number) {
    setPreset(value);
    setIsCustom(false);
  }

  function selectCustom() {
    setPreset(null);
    setIsCustom(true);
  }

  async function handleSubmit() {
    const targetPayload = buildTargetPayload(mode, preset, custom, isCustom);
    const quranPayload =
      frequency === DeedFrequency.Weekly
        ? { ...targetPayload, frequency, target_days: targetDays }
        : { ...targetPayload, frequency };
    await updateMutation.mutateAsync({
      user_deed_config_id: configId,
      key: 'quran',
      quran: quranPayload,
    });
    onSuccess();
  }

  const screenTitle = isPages ? t('goalConfig.quran.pagesTitle') : t('goalConfig.quran.timeTitle');
  const question = isPages ? t('goalConfig.quran.pagesQuestion') : t('goalConfig.quran.timeQuestion');
  const stepperLabel = isPages
    ? t('goalConfig.quran.pages', { count: custom })
    : t('goalConfig.quran.mins', { count: custom });

  return (
    <>
      <Stack.Screen options={{ title: screenTitle }} />
      <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView style={styles.root} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          <ThemedText style={styles.question}>{question}</ThemedText>

          <View style={styles.optionList}>
            {isPages
              ? PAGE_PRESETS.map((p) => (
                  <SelectOption
                    key={p}
                    label={t('goalConfig.quran.pages', { count: p })}
                    selected={preset === p}
                    onPress={() => selectPreset(p)}
                  />
                ))
              : TIME_PRESETS.map((mins) => (
                  <SelectOption
                    key={mins}
                    label={t('goalConfig.quran.mins', { count: mins })}
                    selected={preset === mins}
                    onPress={() => selectPreset(mins)}
                  />
                ))}

            <Pressable
              style={[styles.customOption, isCustom && styles.customOptionSelected]}
              onPress={selectCustom}
            >
              <ThemedText style={styles.customLabel}>{t('goalConfig.quran.custom')}</ThemedText>
            </Pressable>
          </View>

          {isCustom && (
            <View style={styles.stepperSection}>
              <ThemedText style={styles.stepperLabel}>{t('goalConfig.quran.customLabel')}</ThemedText>
              <View style={styles.stepperDivider} />
              <Stepper value={custom} label={stepperLabel} onChange={setCustom} />
            </View>
          )}

          <FrequencyPicker
            frequency={frequency}
            targetDays={targetDays}
            onFrequencyChange={setFrequency}
            onDaysChange={setTargetDays}
          />
        </ScrollView>

        <View style={styles.footer}>
          {updateMutation.isError && (
            <ThemedText style={styles.errorText}>{t('common.error')}</ThemedText>
          )}
          <ThemedButton
            label={updateMutation.isPending ? '' : t('goalConfig.setTarget')}
            onPress={handleSubmit}
            disabled={!canSubmit || updateMutation.isPending}
            loading={updateMutation.isPending}
            fullWidth
          />
        </View>
      </KeyboardAvoidingView>
    </>
  );
}

// ─── Public entry point ───────────────────────────────────────────────────────

export function QuranConfig({
  configId,
  categoryKey,
  existingConfig,
}: Readonly<{
  configId: string;
  categoryKey: 'quran';
  existingConfig?: Record<string, unknown>;
}>) {
  const router = useRouter();
  const { t } = useTranslation();
  const initial = deriveInitial(existingConfig);
  const [phase, setPhase] = useState<Phase>(initial.phase);
  const [showSuccess, setShowSuccess] = useState(false);

  function handleSuccess() {
    setShowSuccess(true);
  }

  function handleDone() {
    setShowSuccess(false);
    router.back();
  }

  return (
    <>
      {phase === 'select-type' && (
        <QuranTypeSelect
          categoryKey={categoryKey}
          initialSelectedType={initial.selectedType}
          existingConfig={existingConfig}
          onContinue={setPhase}
        />
      )}
      {phase === 'pages' && (
        <QuranTargetPicker
          configId={configId}
          mode="pages"
          initial={initial.pages}
          initialFrequency={initial.frequency}
          initialTargetDays={initial.targetDays}
          onSuccess={handleSuccess}
        />
      )}
      {phase === 'time' && (
        <QuranTargetPicker
          configId={configId}
          mode="time"
          initial={initial.time}
          initialFrequency={initial.frequency}
          initialTargetDays={initial.targetDays}
          onSuccess={handleSuccess}
        />
      )}

      <SuccessModal
        visible={showSuccess}
        title={t('goalConfig.targetSet', { name: t(`goals.${categoryKey}`) })}
        onDone={handleDone}
      />
    </>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Palette.background,
  },
  scrollContent: {
    padding: Spacing.lg,
    paddingBottom: 120,
    gap: Spacing.md,
  },
  goalHeader: {
    gap: 4,
    paddingHorizontal: Spacing.lg,
  },
  goalTitle: {
    fontFamily: Fonts.bold,
    fontSize: FontSizes.lg,
    color: Palette.white,
  },
  goalSubtitle: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.sm,
    color: Palette.base400,
  },
  typeList: {
    gap: Spacing.sm,
    paddingHorizontal: Spacing.lg,
  },
  question: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.sm,
    color: Palette.base400,
  },
  optionList: {
    gap: Spacing.xs,
  },
  customOption: {
    backgroundColor: Palette.primaryShade1,
    borderRadius: BorderRadius.lg,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.md,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  customOptionSelected: {
    borderColor: Palette.accent,
  },
  customLabel: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.md,
    color: Palette.white,
  },
  stepperSection: {
    gap: Spacing.md,
    marginTop: Spacing.xs,
  },
  stepperLabel: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.sm,
    color: Palette.base500,
  },
  stepperDivider: {
    height: 1,
    backgroundColor: Palette.primaryShade1,
  },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xl,
    paddingVertical: Spacing.sm,
  },
  stepperBtn: {
    width: 52,
    height: 52,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: Palette.base600,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperSymbol: {
    fontFamily: Fonts.medium,
    fontSize: FontSizes.xl,
    color: Palette.white,
  },
  stepperValue: {
    fontFamily: Fonts.bold,
    fontSize: FontSizes.xxl,
    lineHeight: FontSizes.xxl + 10,
    color: Palette.white,
    flex: 1,
    textAlign: 'center',
  },
  footer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: Palette.background,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.lg,
    borderTopWidth: 1,
    borderTopColor: Palette.primaryShade1,
    gap: Spacing.xs,
  },
  errorText: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.sm,
    color: '#E05252',
    textAlign: 'center',
  },
});
