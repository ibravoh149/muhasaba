import { useMemo, useState } from 'react';
import {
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
import { Stack, useRouter } from 'expo-router';

import { Ionicons } from '@expo/vector-icons';

import { DatePickerSheet } from '@/components/questionnaire/date-picker-sheet';
import { ThemedButton } from '@/components/themed-button';
import { ThemedText } from '@/components/themed-text';
import { BorderRadius, Fonts, FontSizes, Palette, Spacing } from '@/constants/theme';
import { useCalendarPreference } from '@/hooks/use-calendar-preference';

const CATEGORIES = [
  { key: 'salat', label: 'Salat Prayer', image: require('@/assets/images/goals/salat.png') },
  { key: 'quran', label: "Qur'an", image: require('@/assets/images/goals/quran.png') },
  { key: 'fasting', label: 'Fasting', image: require('@/assets/images/goals/fasting.png') },
  { key: 'adhkar', label: 'Dhikr & Adhkar', image: require('@/assets/images/goals/adhkar.png') },
  { key: 'kinship', label: 'Kinship', image: require('@/assets/images/goals/kinship.png') },
  { key: 'kindness', label: 'Acts of Kindness', image: require('@/assets/images/goals/kindness.png') },
] as const;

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

function formatDate(date: Date): string {
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

type Visibility = 'public' | 'private';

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
  children,
}: Readonly<{
  label: string;
  placeholder: string;
  onPress: () => void;
  icon?: string;
  children?: React.ReactNode;
}>) {
  return (
    <View style={styles.field}>
      <ThemedText style={styles.fieldLabel}>{label}</ThemedText>
      <Pressable style={styles.selector} onPress={onPress}>
        {children ?? (
          <ThemedText style={styles.selectorPlaceholder}>{placeholder}</ThemedText>
        )}
        <Ionicons name={icon as never} size={16} color={Palette.base500} />
      </Pressable>
    </View>
  );
}

// ─── Screen ───────────────────────────────────────────────────────────────────

export default function ChallengeCreateScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const calendarType = useCalendarPreference();
  const [step, setStep] = useState<1 | 2>(1);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [categoryKey, setCategoryKey] = useState<string | null>(null);
  const [startDate, setStartDate] = useState<Date | null>(null);
  const [endDate, setEndDate] = useState<Date | null>(null);
  const [visibility, setVisibility] = useState<Visibility>('public');
  const [tempVisibility, setTempVisibility] = useState<Visibility>('public');

  const [visModalVisible, setVisModalVisible] = useState(false);
  const [catModalVisible, setCatModalVisible] = useState(false);
  const [startPickerVisible, setStartPickerVisible] = useState(false);
  const [endPickerVisible, setEndPickerVisible] = useState(false);
  const [endDateReset, setEndDateReset] = useState(false);

  const selectedCategory = CATEGORIES.find((c) => c.key === categoryKey) ?? null;
  const canContinue = name.trim().length > 0 && categoryKey != null && startDate != null && endDate != null;

  const durationDays = useMemo(() => {
    if (!startDate || !endDate) return null;
    return Math.round((endDate.getTime() - startDate.getTime()) / 86_400_000);
  }, [startDate, endDate]);

  const startPickerMin = useMemo(() => tomorrow(), []);
  const endPickerMin = useMemo(() => (startDate ? addDays(startDate, 1) : tomorrow()), [startDate]);

  function handleStartSelect(date: Date) {
    setStartDate(date);
    if (endDate && endDate <= date) {
      setEndDate(null);
      setEndDateReset(true);
    }
  }

  function openVisModal() {
    setTempVisibility(visibility);
    setVisModalVisible(true);
  }

  function handleVisConfirm() {
    setVisibility(tempVisibility);
    setVisModalVisible(false);
  }

  function handlePublish() {
    router.replace('/(screens)/challenge-created');
  }

  // ── Visibility bottom sheet ────────────────────────────────────────────────
  const visModal = (
    <Modal
      visible={visModalVisible}
      transparent
      animationType="slide"
      onRequestClose={() => setVisModalVisible(false)}
    >
      <Pressable style={styles.overlay} onPress={() => setVisModalVisible(false)}>
        <Pressable style={[styles.sheet, { paddingBottom: insets.bottom + Spacing.md }]}>
          <View style={styles.sheetHandle} />
          <View style={styles.sheetHeader}>
            <ThemedText style={styles.sheetTitle}>{t('challengeCreate.visibilitySheetTitle')}</ThemedText>
            <Pressable hitSlop={12} onPress={() => setVisModalVisible(false)}>
              <Ionicons name="close" size={20} color={Palette.base400} />
            </Pressable>
          </View>

          {(['public', 'private'] as Visibility[]).map((opt) => {
            const isSelected = tempVisibility === opt;
            return (
              <Pressable
                key={opt}
                style={[styles.visOption, isSelected && styles.visOptionSelected]}
                onPress={() => setTempVisibility(opt)}
              >
                <View style={styles.visOptionIcon}>
                  <Ionicons
                    name={opt === 'public' ? 'globe-outline' : 'lock-closed-outline'}
                    size={18}
                    color={isSelected ? Palette.primaryShade3 : Palette.base400}
                  />
                </View>
                <View style={styles.visOptionText}>
                  <ThemedText style={[styles.visOptionTitle, isSelected && styles.visOptionTitleSelected]}>
                    {t(opt === 'public' ? 'challengeCreate.publicOption' : 'challengeCreate.privateOption')}
                  </ThemedText>
                  <ThemedText style={styles.visOptionDesc}>
                    {t(opt === 'public' ? 'challengeCreate.publicOptionDesc' : 'challengeCreate.privateOptionDesc')}
                  </ThemedText>
                </View>
                <View style={[styles.radio, isSelected && styles.radioSelected]}>
                  {isSelected && <View style={styles.radioDot} />}
                </View>
              </Pressable>
            );
          })}

          <View style={styles.sheetCta}>
            <ThemedButton label={t('challengeCreate.continueBtn')} onPress={handleVisConfirm} />
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );

  // ── Category picker ────────────────────────────────────────────────────────
  const catModal = (
    <Modal
      visible={catModalVisible}
      transparent
      animationType="slide"
      onRequestClose={() => setCatModalVisible(false)}
    >
      <Pressable style={styles.overlay} onPress={() => setCatModalVisible(false)}>
        <Pressable style={[styles.sheet, { paddingBottom: insets.bottom + Spacing.md }]}>
          <View style={styles.sheetHandle} />
          <View style={styles.sheetHeader}>
            <ThemedText style={styles.sheetTitle}>{t('challengeCreate.categoryLabel')}</ThemedText>
            <Pressable hitSlop={12} onPress={() => setCatModalVisible(false)}>
              <Ionicons name="close" size={20} color={Palette.base400} />
            </Pressable>
          </View>
          <ScrollView>
            {CATEGORIES.map((cat) => {
              const isSelected = categoryKey === cat.key;
              return (
                <Pressable
                  key={cat.key}
                  style={[styles.listOption, isSelected && styles.listOptionSelected]}
                  onPress={() => { setCategoryKey(cat.key); setCatModalVisible(false); }}
                >
                  <Image source={cat.image} style={styles.catOptionImage} contentFit="cover" />
                  <ThemedText style={[styles.listOptionLabel, isSelected && styles.listOptionLabelSelected]}>
                    {cat.label}
                  </ThemedText>
                  {isSelected && (
                    <Ionicons name="checkmark-circle" size={20} color={Palette.primaryShade3} />
                  )}
                </Pressable>
              );
            })}
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );

  // ── Date pickers ───────────────────────────────────────────────────────────
  const startPicker = (
    <DatePickerSheet
      visible={startPickerVisible}
      onClose={() => setStartPickerVisible(false)}
      selectedDate={startDate ?? startPickerMin}
      onSelect={handleStartSelect}
      calendarType={calendarType}
      minDate={startPickerMin}
    />
  );

  const endPicker = (
    <DatePickerSheet
      visible={endPickerVisible}
      onClose={() => setEndPickerVisible(false)}
      selectedDate={endDate ?? endPickerMin}
      onSelect={setEndDate}
      calendarType={calendarType}
      minDate={endPickerMin}
    />
  );

  // ── Step 2: Review ─────────────────────────────────────────────────────────
  if (step === 2) {
    return (
      <>
        <Stack.Screen options={{ title: t('challengeCreate.title') }} />

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 96 }]}
          showsVerticalScrollIndicator={false}
        >
          <StepIndicator step={2} />

          <View style={styles.reviewImageWrap}>
            {selectedCategory ? (
              <Image source={selectedCategory.image} style={styles.reviewImage} contentFit="cover" />
            ) : (
              <View style={[styles.reviewImage, styles.reviewImagePlaceholder]}>
                <Ionicons name="trophy-outline" size={40} color={Palette.base600} />
              </View>
            )}
          </View>

          <View style={styles.reviewCard}>
            {[
              { label: t('challengeCreate.reviewNameLabel'), value: name },
              { label: t('challengeCreate.reviewCategoryLabel'), value: selectedCategory?.label ?? '—' },
              { label: t('challengeCreate.reviewStartDateLabel'), value: startDate ? formatDate(startDate) : '—' },
              { label: t('challengeCreate.reviewEndDateLabel'), value: endDate ? formatDate(endDate) : '—' },
              { label: t('challengeCreate.reviewDurationLabel'), value: durationDays != null ? `${durationDays} ${t('challengeDetail.days')}` : '—' },
              { label: t('challengeCreate.reviewVisibilityLabel'), value: t(visibility === 'public' ? 'challengeCreate.publicOption' : 'challengeCreate.privateOption') },
              ...(description.trim() ? [{ label: t('challengeCreate.reviewDescriptionLabel'), value: description }] : []),
            ].map(({ label, value }, i, arr) => (
              <View key={label}>
                <View style={styles.reviewRow}>
                  <ThemedText style={styles.reviewRowLabel}>{label}</ThemedText>
                  <ThemedText style={styles.reviewRowValue} numberOfLines={4}>{value}</ThemedText>
                </View>
                {i < arr.length - 1 && <View style={styles.reviewDivider} />}
              </View>
            ))}
          </View>
        </ScrollView>

        <View style={[styles.ctaContainer, { paddingBottom: insets.bottom + Spacing.md }]}>
          <ThemedButton label={t('challengeCreate.publishBtn')} onPress={handlePublish} />
          <Pressable onPress={() => setStep(1)} hitSlop={8} style={styles.editLink}>
            <ThemedText style={styles.editLinkText}>{t('challengeCreate.editDetailsBtn')}</ThemedText>
          </Pressable>
        </View>
      </>
    );
  }

  // ── Step 1: Details ────────────────────────────────────────────────────────
  return (
    <>
      <Stack.Screen options={{ title: t('challengeCreate.title') }} />
      {visModal}
      {catModal}
      {startPicker}
      {endPicker}

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 96 }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <StepIndicator step={1} />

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
          onPress={() => setCatModalVisible(true)}
        >
          {selectedCategory ? (
            <>
              <Image source={selectedCategory.image} style={styles.selectorThumb} contentFit="cover" />
              <ThemedText style={styles.selectorValue}>{selectedCategory.label}</ThemedText>
            </>
          ) : null}
        </SelectorRow>

        <SelectorRow
          label={t('challengeCreate.startDateLabel')}
          placeholder={t('challengeCreate.selectDate')}
          onPress={() => setStartPickerVisible(true)}
          icon="calendar-outline"
        >
          {startDate ? (
            <ThemedText style={styles.selectorValue}>{formatDate(startDate)}</ThemedText>
          ) : null}
        </SelectorRow>

        <View style={styles.field}>
          <ThemedText style={styles.fieldLabel}>{t('challengeCreate.endDateLabel')}</ThemedText>
          <Pressable style={styles.selector} onPress={() => { setEndPickerVisible(true); setEndDateReset(false); }}>
            {endDate ? (
              <ThemedText style={styles.selectorValue}>{formatDate(endDate)}</ThemedText>
            ) : (
              <ThemedText style={styles.selectorPlaceholder}>{t('challengeCreate.selectDate')}</ThemedText>
            )}
            <Ionicons name="calendar-outline" size={16} color={Palette.base500} />
          </Pressable>
          {endDateReset && !endDate ? (
            <ThemedText style={styles.fieldHint}>{t('challengeCreate.endDateResetHint')}</ThemedText>
          ) : null}
        </View>

        <SelectorRow
          label={t('challengeCreate.visibilityLabel')}
          placeholder=""
          onPress={openVisModal}
        >
          <Ionicons
            name={visibility === 'public' ? 'globe-outline' : 'lock-closed-outline'}
            size={16}
            color={Palette.primaryShade3}
          />
          <ThemedText style={styles.selectorValue}>
            {t(visibility === 'public' ? 'challengeCreate.publicOption' : 'challengeCreate.privateOption')}
          </ThemedText>
        </SelectorRow>
      </ScrollView>

      <View style={[styles.ctaContainer, { paddingBottom: insets.bottom + Spacing.md }]}>
        <ThemedButton
          label={t('challengeCreate.continueBtn')}
          onPress={() => setStep(2)}
          disabled={!canContinue}
        />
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
  fieldLabel: {
    fontFamily: Fonts.medium,
    fontSize: FontSizes.sm,
    color: Palette.base300,
  },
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

  // ── Bottom modals ──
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
  sheetCta: {
    marginTop: Spacing.sm,
  },

  // ── Visibility options ──
  visOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.md,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: Palette.base700,
  },
  visOptionSelected: {
    borderColor: Palette.primaryShade3,
    backgroundColor: Palette.secondaryTint,
  },
  visOptionIcon: {
    width: 36,
    height: 36,
    borderRadius: BorderRadius.full,
    backgroundColor: Palette.secondaryTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  visOptionText: { flex: 1, gap: 2 },
  visOptionTitle: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.sm,
    color: Palette.base300,
  },
  visOptionTitleSelected: {
    color: Palette.white,
  },
  visOptionDesc: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.xs,
    color: Palette.base500,
  },
  radio: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: Palette.base600,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioSelected: {
    borderColor: Palette.primaryShade3,
  },
  radioDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: Palette.primaryShade3,
  },

  // ── List options (category / duration) ──
  listOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: Spacing.sm + 2,
    paddingHorizontal: Spacing.sm,
    borderRadius: BorderRadius.md,
  },
  listOptionSelected: {
    backgroundColor: Palette.secondaryTint,
  },
  listOptionLabel: {
    flex: 1,
    fontFamily: Fonts.medium,
    fontSize: FontSizes.sm,
    color: Palette.base300,
  },
  listOptionLabelSelected: {
    color: Palette.white,
  },
  catOptionImage: {
    width: 36,
    height: 36,
    borderRadius: BorderRadius.sm,
  },

  // ── Review (step 2) ──
  reviewImageWrap: {
    alignItems: 'center',
    marginVertical: Spacing.md,
  },
  reviewImage: {
    width: 110,
    height: 110,
    borderRadius: 55,
  },
  reviewImagePlaceholder: {
    backgroundColor: Palette.primaryShade1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  reviewCard: {
    backgroundColor: Palette.primaryShade1,
    borderRadius: BorderRadius.xl,
    overflow: 'hidden',
  },
  reviewRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm + 4,
    gap: Spacing.md,
  },
  reviewRowLabel: {
    fontFamily: Fonts.medium,
    fontSize: FontSizes.sm,
    color: Palette.base400,
    minWidth: 90,
  },
  reviewRowValue: {
    flex: 1,
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.sm,
    color: Palette.white,
    textAlign: 'right',
  },
  reviewDivider: {
    height: 1,
    backgroundColor: Palette.base800,
    marginHorizontal: Spacing.md,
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
