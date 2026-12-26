import { type ReactNode, useState } from "react";
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  View,
} from "react-native";
import { useTranslation } from "react-i18next";

import { Ionicons } from "@expo/vector-icons";

import { HintedScrollView } from "@/components/more-below";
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
import i18n from "@/i18n";
import { toHijri } from "@/lib/hijri";

function formatChipDate(
  date: Date,
  calendarType: "gregorian" | "hijri",
): string {
  if (calendarType === "hijri") {
    const h = toHijri(date);
    return `${h.day} ${i18n.t(`calendar.hijriMonths.${h.month}`)} ${h.year}`;
  }
  return new Intl.DateTimeFormat(i18n.language, {
    weekday: "short",
    day: "numeric",
    month: "short",
  }).format(date);
}

export function QuestionnaireShell({
  isExempt = false,
  showExemption = false,
  showDateChip = true,
  onExemptChange,
  onSubmit,
  isPending = false,
  canSubmit = false,
  selectedDate,
  onDateChange,
  startDate,
  footer,
  intro,
  stickyHeader,
  aboveSave,
  children,
}: Readonly<{
  isExempt?: boolean;
  showExemption?: boolean;
  showDateChip?: boolean;
  onExemptChange?: (v: boolean) => void;
  onSubmit?: () => void;
  isPending?: boolean;
  canSubmit?: boolean;
  selectedDate?: Date;
  onDateChange?: (date: Date) => void;
  /** The goal's first day: earlier days cannot be picked. */
  startDate?: Date;
  footer?: ReactNode;
  intro?: ReactNode;
  stickyHeader?: ReactNode;
  aboveSave?: ReactNode;
  children: ReactNode;
}>) {
  const { t } = useTranslation();
  const calendarType = useCalendarPreference();
  const [datePickerVisible, setDatePickerVisible] = useState(false);
  const [footerHeight, setFooterHeight] = useState(0);
  const [today] = useState(() => new Date());

  const resolvedDate = selectedDate ?? new Date();
  const dateLabel = formatChipDate(resolvedDate, calendarType);
  const isToday = resolvedDate.toDateString() === new Date().toDateString();

  const pinned = !!stickyHeader && !isExempt;
  const head = (
    <>
      {showDateChip && (
        <Pressable style={styles.dateChip} onPress={() => setDatePickerVisible(true)} accessibilityRole="button">
          {isToday ? <ThemedText style={styles.dateToday}>{t("dashboard.today")}</ThemedText> : null}
          <ThemedText style={styles.dateText}>{dateLabel}</ThemedText>
          <Ionicons name="chevron-down" size={14} color={Palette.base400} />
        </Pressable>
      )}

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

      {isExempt ? null : intro}
    </>
  );

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <HintedScrollView
        bottomInset={footerHeight}
        style={styles.screen}
        contentContainerStyle={[styles.content, aboveSave ? styles.contentAboveSave : null]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        stickyHeaderIndices={pinned ? [1] : undefined}
      >
        {pinned ? <View style={styles.block}>{head}</View> : head}
        {pinned ? <View style={styles.sticky}>{stickyHeader}</View> : null}
        {pinned ? <View style={styles.block}>{children}</View> : !isExempt && children}
      </HintedScrollView>

      <View style={styles.footer} onLayout={(event) => setFooterHeight(event.nativeEvent.layout.height)}>
        {isExempt ? null : aboveSave}
        {footer ?? (
          <ThemedButton
            label={t("questionnaire.save")}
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
          minDate={startDate}
          maxDate={startDate ? today : undefined}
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
  contentAboveSave: {
    paddingBottom: 164,
  },
  block: {
    gap: Spacing.md,
  },
  sticky: {
    backgroundColor: Palette.background,
    paddingBottom: Spacing.sm,
  },
  dateChip: {
    alignSelf: "center",
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.xs + 2,
    backgroundColor: Palette.primaryShade1,
    borderRadius: BorderRadius.full,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  dateToday: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.xs,
    color: Palette.primaryShade3,
  },
  dateText: {
    fontFamily: Fonts.medium,
    fontSize: FontSizes.xs,
    color: Palette.base300,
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
    paddingTop: Spacing.sm,
    gap: Spacing.sm,
    backgroundColor: Palette.background,
  },
});
