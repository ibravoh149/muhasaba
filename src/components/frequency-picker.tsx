import { useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { SelectOption } from '@/components/select-option';
import { ThemedText } from '@/components/themed-text';
import { BorderRadius, Fonts, FontSizes, Palette, Spacing } from '@/constants/theme';
import { DeedFrequency } from '@/types/deed';

export const DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const;
export type DayKey = (typeof DAYS)[number];

export function DayChips({
  selected,
  onChange,
}: Readonly<{ selected: DayKey[]; onChange: (days: DayKey[]) => void }>) {
  const { i18n } = useTranslation();

  const dayLabels = useMemo(
    () =>
      DAYS.map((_, i) =>
        new Intl.DateTimeFormat(i18n.language, { weekday: 'short' })
          .format(new Date(2024, 0, 8 + i)) // Jan 8 2024 = Monday
          .slice(0, 2)
          .toUpperCase(),
      ),
    [i18n.language],
  );

  function toggle(day: DayKey) {
    if (selected.includes(day)) {
      onChange(selected.filter((d) => d !== day));
    } else {
      onChange([...selected, day]);
    }
  }

  return (
    <View style={styles.dayRow}>
      {DAYS.map((day, i) => (
        <Pressable
          key={day}
          style={[styles.dayChip, selected.includes(day) && styles.dayChipSelected]}
          onPress={() => toggle(day)}
        >
          <ThemedText style={[styles.dayChipText, selected.includes(day) && styles.dayChipTextSelected]}>
            {dayLabels[i]}
          </ThemedText>
        </Pressable>
      ))}
    </View>
  );
}

export function FrequencyPicker({
  frequency,
  targetDays,
  onFrequencyChange,
  onDaysChange,
}: Readonly<{
  frequency: DeedFrequency;
  targetDays: DayKey[];
  onFrequencyChange: (f: DeedFrequency) => void;
  onDaysChange: (days: DayKey[]) => void;
}>) {
  const { t } = useTranslation();

  return (
    <View style={styles.frequencySection}>
      <ThemedText style={styles.sectionLabel}>{t('goalConfig.frequencyLabel')}</ThemedText>
      <View style={styles.frequencyOptions}>
        <SelectOption
          label={t('goalConfig.daily')}
          description={t('goalConfig.dailyDesc')}
          selected={frequency === DeedFrequency.Daily}
          onPress={() => onFrequencyChange(DeedFrequency.Daily)}
        />
        <SelectOption
          label={t('goalConfig.weekly')}
          description={t('goalConfig.weeklyDesc')}
          selected={frequency === DeedFrequency.Weekly}
          onPress={() => onFrequencyChange(DeedFrequency.Weekly)}
        />
      </View>
      {frequency === DeedFrequency.Weekly && (
        <DayChips selected={targetDays} onChange={onDaysChange} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  frequencySection: {
    gap: Spacing.sm,
    marginTop: Spacing.xs,
  },
  sectionLabel: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.xs,
    color: Palette.base400,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  frequencyOptions: {
    gap: Spacing.xs,
  },
  dayRow: {
    flexDirection: 'row',
    gap: Spacing.xs,
    marginTop: Spacing.xs,
  },
  dayChip: {
    flex: 1,
    height: 40,
    borderRadius: BorderRadius.md,
    backgroundColor: Palette.primaryShade1,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'transparent',
  },
  dayChipSelected: {
    borderColor: Palette.accent,
    backgroundColor: Palette.secondaryTint,
  },
  dayChipText: {
    fontFamily: Fonts.medium,
    fontSize: FontSizes.xs,
    color: Palette.base500,
  },
  dayChipTextSelected: {
    color: Palette.accent,
  },
});
