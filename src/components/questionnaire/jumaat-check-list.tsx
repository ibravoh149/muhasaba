import { Pressable, StyleSheet, View } from "react-native";
import { useTranslation } from "react-i18next";

import { SelectOption } from "@/components/select-option";
import { ThemedText } from "@/components/themed-text";
import { BorderRadius, Fonts, FontSizes, Palette, Spacing } from "@/constants/theme";

export const JUMAAT_RITUALS = [
  "ghusl",
  "surah_kahf",
  "nails",
  "perfume",
  "best_clothes",
  "early_mosque",
  "salawat",
] as const;

function AttendanceButton({
  label,
  selected,
  onPress,
}: Readonly<{ label: string; selected: boolean; onPress: () => void }>) {
  return (
    <Pressable
      style={[styles.attendanceBtn, selected && styles.attendanceBtnSelected]}
      onPress={onPress}
    >
      <ThemedText style={[styles.attendanceBtnLabel, selected && styles.attendanceBtnLabelSelected]}>
        {label}
      </ThemedText>
      <View style={[styles.radio, selected && styles.radioSelected]}>
        {selected && <View style={styles.radioDot} />}
      </View>
    </Pressable>
  );
}


export function JumaatCheckList({
  attended,
  onAttendedChange,
  selectedRituals,
  onRitualToggle,
}: Readonly<{
  attended: boolean | null;
  onAttendedChange: (v: boolean) => void;
  selectedRituals: Set<string>;
  onRitualToggle: (key: string) => void;
}>) {
  const { t } = useTranslation();

  return (
    <View style={styles.root}>
      <View style={styles.section}>
        <ThemedText style={styles.sectionTitle}>
          {t("questionnaire.jumaat.attendedQuestion")}
        </ThemedText>
        <View style={styles.attendanceBtns}>
          <AttendanceButton
            label={t("questionnaire.jumaat.yes")}
            selected={attended === true}
            onPress={() => onAttendedChange(true)}
          />
          <AttendanceButton
            label={t("questionnaire.jumaat.no")}
            selected={attended === false}
            onPress={() => onAttendedChange(false)}
          />
        </View>
      </View>

      <View style={styles.section}>
        <ThemedText style={styles.sectionTitle}>
          {t("questionnaire.jumaat.ritualsTitle")}
        </ThemedText>
        <ThemedText style={styles.sectionSubtitle}>
          {t("questionnaire.jumaat.ritualsSubtitle")}
        </ThemedText>
        <View style={styles.ritualList}>
          {JUMAAT_RITUALS.map((key) => (
            <SelectOption
              key={key}
              label={t(`questionnaire.jumaat.${key}`)}
              selected={selectedRituals.has(key)}
              onPress={() => onRitualToggle(key)}
              multiSelect
            />
          ))}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    gap: Spacing.lg,
  },
  section: {
    gap: Spacing.sm,
  },
  sectionTitle: {
    fontFamily: Fonts.bold,
    fontSize: FontSizes.lg,
    lineHeight: 26,
    color: Palette.white,
  },
  sectionSubtitle: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.sm,
    color: Palette.base400,
  },
  attendanceBtns: {
    flexDirection: "row",
    gap: Spacing.sm,
  },
  attendanceBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    borderWidth: 1,
    borderColor: Palette.base700,
    borderRadius: BorderRadius.md,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.md,
  },
  attendanceBtnSelected: {
    borderColor: Palette.accent,
    backgroundColor: Palette.primaryShade1,
  },
  attendanceBtnLabel: {
    flex: 1,
    fontFamily: Fonts.medium,
    fontSize: FontSizes.sm,
    color: Palette.base400,
  },
  attendanceBtnLabelSelected: {
    color: Palette.white,
  },
  radio: {
    width: 18,
    height: 18,
    borderRadius: BorderRadius.full,
    borderWidth: 1.5,
    borderColor: Palette.base500,
    alignItems: "center",
    justifyContent: "center",
  },
  radioSelected: {
    borderColor: Palette.accent,
    backgroundColor: Palette.accent,
  },
  radioDot: {
    width: 7,
    height: 7,
    borderRadius: BorderRadius.full,
    backgroundColor: Palette.background,
  },
  ritualList: {
    gap: 2,
  },
});
