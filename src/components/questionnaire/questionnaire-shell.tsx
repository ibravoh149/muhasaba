import { type ReactNode, useState } from "react";
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { useTranslation } from "react-i18next";

import { Ionicons } from "@expo/vector-icons";

import { DatePickerSheet } from "@/components/questionnaire/date-picker-sheet";
import { SelectOption } from "@/components/select-option";
import { ThemedButton } from "@/components/themed-button";
import { ThemedText } from "@/components/themed-text";
import {
  BorderRadius,
  Fonts,
  FontSizes,
  Palette,
  Spacing,
} from "@/constants/theme";
import { useCalendarPreference } from "@/hooks/use-calendar-preference";
import { GREGORIAN_MONTHS, HIJRI_MONTHS, toHijri } from "@/lib/hijri";

const GREGORIAN_DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function formatChipDate(
  date: Date,
  calendarType: "gregorian" | "hijri",
): string {
  if (calendarType === "hijri") {
    const h = toHijri(date);
    return `${h.day} ${HIJRI_MONTHS[h.month - 1]} ${h.year}`;
  }
  const dayName = GREGORIAN_DAY_NAMES[date.getDay()];
  const day = date.getDate();
  const month = GREGORIAN_MONTHS[date.getMonth()].slice(0, 3);
  const year = date.getFullYear();
  return `${dayName}, ${day} ${month} ${year}`;
}

export function QuestionnaireShell({
  goalName,
  goalSubtitle,
  isExempt = false,
  showExemption = false,
  showDateChip = true,
  onExemptChange,
  onSubmit,
  isPending = false,
  canSubmit = false,
  selectedDate,
  onDateChange,
  footer,
  children,
}: Readonly<{
  goalName: string;
  goalSubtitle?: string;
  isExempt?: boolean;
  showExemption?: boolean;
  showDateChip?: boolean;
  onExemptChange?: (v: boolean) => void;
  onSubmit?: () => void;
  isPending?: boolean;
  canSubmit?: boolean;
  selectedDate?: Date;
  onDateChange?: (date: Date) => void;
  footer?: ReactNode;
  children: ReactNode;
}>) {
  const { t } = useTranslation();
  const calendarType = useCalendarPreference();
  const [datePickerVisible, setDatePickerVisible] = useState(false);

  const resolvedDate = selectedDate ?? new Date();
  const dateLabel = formatChipDate(resolvedDate, calendarType);

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        style={styles.screen}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Date chip sits above the goal name */}
        {showDateChip && (
          <Pressable
            style={styles.dateChip}
            onPress={() => setDatePickerVisible(true)}
          >
            <Ionicons name="calendar-outline" size={16} color={Palette.base400} />
            <ThemedText style={styles.dateText}>{dateLabel}</ThemedText>
            <Ionicons name="chevron-down" size={14} color={Palette.base400} />
          </Pressable>
        )}

        <View style={styles.goalHeader}>
          <ThemedText style={styles.goalName}>{goalName}</ThemedText>
          <ThemedText style={styles.goalSubtitle}>
            {goalSubtitle ?? t("questionnaire.reflectOnPrayers")}
          </ThemedText>
        </View>

        {showExemption && (
          <SelectOption
            multiSelect
            selected={isExempt}
            onPress={() => onExemptChange?.(!isExempt)}
            label={t("questionnaire.offSalat")}
            description={t("questionnaire.offSalatDesc")}
            icon={
              <View style={styles.exemptionIconCircle}>
                <Image
                  source={require("@/assets/images/hijabi.png")}
                  style={styles.exemptionImg}
                />
              </View>
            }
          />
        )}

        {!isExempt && children}
      </ScrollView>

      <View style={styles.footer}>
        {footer ?? (
          <ThemedButton
            label={t("questionnaire.update")}
            onPress={onSubmit}
            disabled={isPending || !canSubmit}
            fullWidth
          />
        )}
      </View>

      {showDateChip && (
        <DatePickerSheet
          visible={datePickerVisible}
          onClose={() => setDatePickerVisible(false)}
          selectedDate={resolvedDate}
          onSelect={onDateChange ?? (() => {})}
          calendarType={calendarType}
        />
      )}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
    backgroundColor: Palette.background,
  },
  screen: {
    flex: 1,
  },
  content: {
    padding: Spacing.lg,
    paddingBottom: 100,
    gap: Spacing.md,
  },
  goalHeader: {
    gap: 4,
  },
  goalName: {
    fontFamily: Fonts.bold,
    fontSize: FontSizes.lg,
    color: Palette.white,
  },
  goalSubtitle: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.sm,
    color: Palette.base400,
  },
  dateChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.xs,
    backgroundColor: Palette.primaryShade1,
    borderRadius: BorderRadius.lg,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
  },
  dateText: {
    flex: 1,
    fontFamily: Fonts.medium,
    fontSize: FontSizes.sm,
    color: Palette.white,
  },
  exemptionIconCircle: {
    width: 30,
    height: 30,
    borderRadius: 22,
    backgroundColor: Palette.background,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    flexShrink: 0,
  },
  exemptionImg: {
    width: 16,
    height: 16,
    tintColor: Palette.white,
  },
  footer: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    padding: Spacing.lg,
  },
});
