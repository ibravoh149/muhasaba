import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { BorderRadius, Fonts, FontSizes, Palette, Spacing } from '@/constants/theme';

/** Quick amounts as chips, with a number field for anything else. */
export function AmountPicker({
  presets,
  value,
  onChange,
  formatLabel,
  otherPlaceholder,
  onOtherFocus,
}: Readonly<{
  presets: readonly number[];
  value: number | null;
  onChange: (value: number | null) => void;
  formatLabel: (amount: number) => string;
  otherPlaceholder: string;
  onOtherFocus?: () => void;
}>) {
  const isPreset = value !== null && presets.includes(value);
  const otherText = value === null || isPreset ? '' : String(value);

  return (
    <View style={styles.root}>
      <View style={styles.chips}>
        {presets.map((amount) => {
          const on = value === amount;
          return (
            <Pressable
              key={amount}
              style={[styles.chip, on && styles.chipOn]}
              onPress={() => onChange(amount)}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
            >
              <ThemedText style={[styles.chipText, on && styles.chipTextOn]}>{formatLabel(amount)}</ThemedText>
            </Pressable>
          );
        })}
      </View>
      <TextInput
        style={[styles.input, otherText.length > 0 && styles.inputOn]}
        placeholder={otherPlaceholder}
        placeholderTextColor={Palette.base500}
        keyboardType="number-pad"
        maxLength={4}
        value={otherText}
        onFocus={onOtherFocus}
        onChangeText={(text) => {
          const amount = Number.parseInt(text.replaceAll(/\D/g, ''), 10);
          onChange(Number.isNaN(amount) || amount <= 0 ? null : amount);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    gap: Spacing.sm,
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
    fontFamily: Fonts.medium,
    fontSize: FontSizes.md,
    color: Palette.white,
  },
  inputOn: {
    borderColor: Palette.accent,
  },
});
