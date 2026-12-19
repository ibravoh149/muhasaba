import { useEffect, useMemo, useState } from "react";
import { Animated, Easing, Modal, Pressable, StyleSheet, View } from "react-native";
import { useTranslation } from "react-i18next";

import { Ionicons } from "@expo/vector-icons";

import { ThemedText } from "@/components/themed-text";
import {
  BorderRadius,
  Fonts,
  FontSizes,
  LineHeights,
  Palette,
  Spacing,
} from "@/constants/theme";
import { flipInRtl } from "@/lib/rtl";

const HEAT_LEVELS = [
  { max: 0, color: "#1E2C2C" as const, label: "0%" },
  { max: 0.25, color: "#1E3C3A" as const, label: "1-25%" },
  { max: 0.5, color: "#27595A" as const, label: "25-50%" },
  { max: 0.75, color: "#32807C" as const, label: "50-75%" },
  { max: 1.0, color: Palette.primaryShade3, label: "75-100%" },
] as const;

export function scoreToColor(score: number): string {
  for (const level of HEAT_LEVELS) {
    if (score <= level.max) return level.color;
  }
  return Palette.primaryShade3;
}

export function ActivityInfoModal({
  visible,
  onClose,
}: Readonly<{
  visible: boolean;
  onClose: () => void;
}>) {
  const { t } = useTranslation();

  const levelDescs = [
    t("dashboard.heatmapLevelNone"),
    t("dashboard.heatmapLevelMinimal"),
    t("dashboard.heatmapLevelLow"),
    t("dashboard.heatmapLevelMid"),
    t("dashboard.heatmapLevelHigh"),
  ];

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View style={styles.modalOverlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={styles.modalCard}>
          <Pressable style={styles.modalClose} onPress={onClose} hitSlop={12}>
            <Ionicons name="close" size={20} color={Palette.white} />
          </Pressable>

          <View style={styles.modalIconCircle}>
            <Ionicons name="information" size={24} color={Palette.white} />
          </View>

          <ThemedText style={styles.modalTitle}>
            {t("dashboard.heatmapInfoTitle")}
          </ThemedText>

          <ThemedText style={styles.modalDesc}>
            {t("dashboard.heatmapInfoDesc")}
          </ThemedText>

          <View style={styles.modalLegend}>
            {HEAT_LEVELS.map((level, i) => (
              <View key={level.label} style={styles.modalLegendRow}>
                <View
                  style={[
                    styles.modalLegendBox,
                    { backgroundColor: level.color },
                  ]}
                />
                <ThemedText style={styles.modalLegendPercent}>
                  {level.label}
                </ThemedText>
                <ThemedText style={styles.modalLegendDesc}>
                  ({levelDescs[i]})
                </ThemedText>
              </View>
            ))}
          </View>

          <ThemedText style={styles.modalExample}>
            {t("dashboard.heatmapInfoExample")}
          </ThemedText>

          <ThemedText style={styles.modalTip}>
            {t("dashboard.heatmapInfoTip")}
          </ThemedText>

          <Pressable style={styles.modalGotIt} onPress={onClose}>
            <ThemedText style={styles.modalGotItText}>
              {t("dashboard.heatmapGotIt")}
            </ThemedText>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

export function ActivityHeatmap({
  data,
  month,
  year,
  onMonthChange,
  title,
  subtitle,
  label,
  onInfoPress,
  onSeeAllPress,
  onCellPress,
  isLoading = false,
  showLegend = false,
  showNavArrows = true,
  showNavBackground = true,
}: Readonly<{
  data: Record<string, number>;
  month: number;
  year: number;
  onMonthChange: (year: number, month: number) => void;
  title?: string;
  subtitle?: string;
  // A section label on the left puts the month switcher on the same line.
  label?: string;
  onInfoPress?: () => void;
  onSeeAllPress?: () => void;
  onCellPress?: (dateKey: string) => void;
  isLoading?: boolean;
  showLegend?: boolean;
  showNavArrows?: boolean;
  showNavBackground?: boolean;
}>) {
  const { i18n, t } = useTranslation();
  const now = new Date();
  const todayKey = [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0"),
  ].join("-");

  const isCurrentMonth = year === now.getFullYear() && month === now.getMonth();

  const [monthPickerVisible, setMonthPickerVisible] = useState(false);
  const [pickerYear, setPickerYear] = useState(year);

  const monthNames = useMemo(
    () =>
      Array.from({ length: 12 }, (_, i) =>
        new Intl.DateTimeFormat(i18n.language, { month: 'short' }).format(new Date(2024, i, 1)),
      ),
    [i18n.language],
  );

  function openMonthPicker() {
    setPickerYear(year);
    setMonthPickerVisible(true);
  }

  const [gridOpacityAnim] = useState(() => new Animated.Value(1));

  useEffect(() => {
    if (isLoading) {
      Animated.loop(
        Animated.sequence([
          Animated.timing(gridOpacityAnim, { toValue: 0.3, duration: 600, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
          Animated.timing(gridOpacityAnim, { toValue: 1, duration: 600, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        ]),
      ).start();
    } else {
      gridOpacityAnim.stopAnimation();
      Animated.timing(gridOpacityAnim, { toValue: 1, duration: 200, useNativeDriver: true }).start();
    }
    return () => gridOpacityAnim.stopAnimation();
  }, [isLoading, gridOpacityAnim]);

  const dayLabels = useMemo(
    () =>
      Array.from({ length: 7 }, (_, i) =>
        new Intl.DateTimeFormat(i18n.language, { weekday: "short" })
          .format(new Date(2024, 0, 7 + i))
          .toUpperCase()
          .slice(0, 3),
      ),
    [i18n.language],
  );

  const cells = useMemo<(string | null)[]>(() => {
    const firstDay = new Date(year, month, 1);
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const result: (string | null)[] = new Array<null>(firstDay.getDay()).fill(
      null,
    );
    for (let d = 1; d <= daysInMonth; d++) {
      result.push(
        [
          year,
          String(month + 1).padStart(2, "0"),
          String(d).padStart(2, "0"),
        ].join("-"),
      );
    }
    while (result.length < 42) result.push(null);
    return result;
  }, [year, month]);

  const weeks = useMemo(() => {
    const out: (string | null)[][] = [];
    for (let i = 0; i < cells.length; i += 7) out.push(cells.slice(i, i + 7));
    return out;
  }, [cells]);

  function goToPrev() {
    if (month === 0) onMonthChange(year - 1, 11);
    else onMonthChange(year, month - 1);
  }

  function goToNext() {
    if (isCurrentMonth) return;
    if (month === 11) onMonthChange(year + 1, 0);
    else onMonthChange(year, month + 1);
  }

  return (
    <View style={styles.container}>
      {!!title && (
        <View style={styles.sectionHeader}>
          <ThemedText style={styles.sectionTitle}>{title}</ThemedText>
          <View style={styles.sectionHeaderRight}>
            {!!onInfoPress && (
              <Pressable onPress={onInfoPress} hitSlop={16} style={styles.infoButton}>
                <Ionicons name="information-circle-outline" size={18} color={Palette.base400} />
              </Pressable>
            )}
            {!!onSeeAllPress && (
              <Pressable onPress={onSeeAllPress} hitSlop={8}>
                <ThemedText style={styles.seeAll}>{t('dashboard.seeAll')}</ThemedText>
              </Pressable>
            )}
          </View>
        </View>
      )}

      {!!subtitle && (
        <ThemedText style={styles.sectionSubtitle}>{subtitle}</ThemedText>
      )}

      {label ? (
        <View style={styles.sectionHeader}>
          <ThemedText style={styles.inlineLabel}>{label}</ThemedText>
          <View style={styles.inlineNav}>
            <Pressable onPress={goToPrev} hitSlop={12} accessibilityRole="button">
              <Ionicons name="chevron-back" size={16} color={Palette.base300} style={flipInRtl} />
            </Pressable>
            <Pressable onPress={openMonthPicker} hitSlop={8} accessibilityRole="button">
              <ThemedText style={styles.navTitle}>
                {new Intl.DateTimeFormat(i18n.language, { month: 'long', year: 'numeric' }).format(new Date(year, month, 1))}
              </ThemedText>
            </Pressable>
            <Pressable onPress={goToNext} hitSlop={12} style={{ opacity: isCurrentMonth ? 0.3 : 1 }} accessibilityRole="button">
              <Ionicons name="chevron-forward" size={16} color={Palette.base300} style={flipInRtl} />
            </Pressable>
          </View>
        </View>
      ) : (
        <View style={[styles.navCard, !showNavBackground && styles.navCardTransparent]}>
          {showNavArrows && (
            <Pressable onPress={goToPrev} hitSlop={12} style={styles.chevronRing}>
              <Ionicons name="chevron-back" size={16} color={Palette.white} style={flipInRtl} />
            </Pressable>
          )}
          <Pressable onPress={openMonthPicker} hitSlop={8} style={styles.navTitleBtn}>
            <ThemedText style={styles.navTitle}>
              {new Intl.DateTimeFormat(i18n.language, { month: 'long', year: 'numeric' }).format(new Date(year, month, 1))}
            </ThemedText>
          </Pressable>
          {showNavArrows && (
            <Pressable
              onPress={goToNext}
              hitSlop={12}
              style={[styles.chevronRing, { opacity: isCurrentMonth ? 0.3 : 1 }]}
            >
              <Ionicons name="chevron-forward" size={16} color={Palette.white} style={flipInRtl} />
            </Pressable>
          )}
        </View>
      )}

      <View style={styles.gridSection}>
        <View style={styles.row}>
          {dayLabels.map((label) => (
            <View key={label} style={styles.dayLabelCell}>
              <ThemedText style={styles.dayLabel}>{label}</ThemedText>
            </View>
          ))}
        </View>

        <Animated.View style={[styles.grid, { opacity: gridOpacityAnim }]}>
          {weeks.map((week, wi) => {
            const rowKey = week.find((d) => d !== null) ?? `row-${wi}`;
            return (
              <View key={rowKey} style={styles.row}>
                {week.map((dateKey, di) => {
                  const cellKey = dateKey ?? `blank-${di}`;
                  if (!dateKey)
                    return <View key={cellKey} style={styles.cell} />;

                  const isToday = dateKey === todayKey;
                  const isFuture = dateKey > todayKey;
                  const score = data[dateKey] ?? 0;
                  const bgColor = isFuture
                    ? HEAT_LEVELS[0].color
                    : scoreToColor(score);
                  const dayNum = Number.parseInt(dateKey.split("-")[2], 10);

                  return (
                    <Pressable
                      key={cellKey}
                      style={styles.cell}
                      onPress={() => onCellPress?.(dateKey)}
                      disabled={!onCellPress || isFuture}
                    >
                      <View
                        style={[
                          styles.tile,
                          { backgroundColor: bgColor },
                          isToday && styles.tileToday,
                        ]}
                      >
                        <ThemedText
                          style={[
                            styles.dayNumber,
                            isFuture && styles.dayNumberFuture,
                            (isToday || score > 0) && styles.dayNumberActive,
                            !isFuture && score > 0.75 && styles.dayNumberOnBright,
                          ]}
                        >
                          {dayNum}
                        </ThemedText>
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            );
          })}
        </Animated.View>

        {showLegend && (
          <View style={styles.legend}>
            <ThemedText style={styles.legendLabel}>{t("dashboard.heatmapLess")}</ThemedText>
            {HEAT_LEVELS.map((level) => (
              <View key={level.label} style={[styles.legendBox, { backgroundColor: level.color }]} />
            ))}
            <ThemedText style={styles.legendLabel}>{t("dashboard.heatmapMore")}</ThemedText>
          </View>
        )}
      </View>

      {/* Month picker modal */}
      <Modal
        visible={monthPickerVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setMonthPickerVisible(false)}
        statusBarTranslucent
      >
        <View style={styles.mpOverlay}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setMonthPickerVisible(false)} />
          <View style={styles.mpCard}>
            {/* Year row */}
            <View style={styles.mpYearRow}>
              <Pressable onPress={() => setPickerYear(y => y - 1)} hitSlop={12}>
                <Ionicons name="chevron-back" size={20} color={Palette.white} style={flipInRtl} />
              </Pressable>
              <ThemedText style={styles.mpYearLabel}>{pickerYear}</ThemedText>
              <Pressable
                onPress={() => setPickerYear(y => y + 1)}
                disabled={pickerYear >= now.getFullYear()}
                hitSlop={12}
              >
                <Ionicons
                  name="chevron-forward"
                  size={20}
                  color={pickerYear >= now.getFullYear() ? Palette.base600 : Palette.white}
                />
              </Pressable>
            </View>

            {/* 3 rows × 4 months */}
            {[0, 4, 8].map(rowStart => (
              <View key={rowStart} style={styles.mpMonthRow}>
                {monthNames.slice(rowStart, rowStart + 4).map((name, i) => {
                  const mi = rowStart + i;
                  const isFuture =
                    pickerYear === now.getFullYear() && mi > now.getMonth();
                  const isSelected = pickerYear === year && mi === month;
                  return (
                    <Pressable
                      key={mi}
                      style={[
                        styles.mpMonthBtn,
                        isSelected && styles.mpMonthBtnSelected,
                      ]}
                      onPress={() => {
                        onMonthChange(pickerYear, mi);
                        setMonthPickerVisible(false);
                      }}
                      disabled={isFuture}
                    >
                      <ThemedText
                        style={[
                          styles.mpMonthText,
                          isSelected && styles.mpMonthTextSelected,
                          isFuture && styles.mpMonthTextDisabled,
                        ]}
                      >
                        {name}
                      </ThemedText>
                    </Pressable>
                  );
                })}
              </View>
            ))}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.xs,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  sectionHeaderRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
  },
  seeAll: {
    fontFamily: Fonts.medium,
    fontSize: FontSizes.xs,
    color: Palette.base400,
  },
  sectionTitle: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.xs,
    color: Palette.white,
    textTransform: "uppercase",
    letterSpacing: 0.8,
  },
  sectionSubtitle: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.xs,
    color: Palette.base400,
    lineHeight: LineHeights.xs,
  },
  infoButton: {
    padding: 4,
  },
  inlineLabel: {
    fontFamily: Fonts.medium,
    fontSize: FontSizes.xs,
    letterSpacing: 0.6,
    textTransform: "uppercase",
    color: Palette.base400,
  },
  inlineNav: { flexDirection: "row", alignItems: "center", gap: Spacing.sm + 2 },
  navCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: Palette.primaryShade1,
    borderRadius: BorderRadius.lg,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    height: 50,
  },
  navCardTransparent: {
    backgroundColor: 'transparent',
    borderRadius: 0,
  },
  navTitleBtn: {
    flex: 1,
    alignItems: 'center',
  },
  navTitle: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.sm,
    color: Palette.white,
  },
  chevronRing: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Palette.base600,
    alignItems: "center",
    justifyContent: "center",
  },
  gridSection: {
    borderRadius: BorderRadius.lg,
    padding: 10,
  },
  row: {
    flexDirection: "row",
    gap: 4,
  },
  cell: {
    flex: 1,
    aspectRatio: 1.25,
    alignItems: "center",
    justifyContent: "center",
  },
  dayLabelCell: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 6,
  },
  dayLabel: {
    fontFamily: Fonts.medium,
    fontSize: 9,
    color: Palette.base500,
  },
  grid: {
    gap: 4,
  },
  tile: {
    width: "100%",
    height: "100%",
    borderRadius: BorderRadius.md,
    alignItems: "center",
    justifyContent: "center",
  },
  tileToday: {
    borderWidth: 1.5,
    borderColor: Palette.accent,
  },
  dayNumber: {
    fontFamily: Fonts.medium,
    fontSize: 11,
    lineHeight: 14,
    color: Palette.base500,
  },
  dayNumberFuture: { color: Palette.base700 },
  dayNumberActive: { fontFamily: Fonts.bold, color: Palette.white },
  dayNumberOnBright: { color: Palette.background },
  legend: {
    flexDirection: "row",
    justifyContent: "flex-end",
    alignItems: "center",
    gap: 4,
    paddingTop: Spacing.sm,
  },
  legendBox: {
    width: 12,
    height: 12,
    borderRadius: BorderRadius.sm,
  },
  legendLabel: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.xs,
    color: Palette.base400,
  },
  // ActivityInfoModal styles
  modalOverlay: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(0,0,0,0.75)",
    padding: Spacing.lg,
  },
  modalCard: {
    width: "100%",
    backgroundColor: Palette.primaryShade1,
    borderRadius: BorderRadius.xl,
    padding: Spacing.lg,
    alignItems: "center",
    gap: Spacing.md,
  },
  modalClose: {
    position: "absolute",
    top: Spacing.md,
    right: Spacing.md,
  },
  modalIconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: Palette.primary,
    alignItems: "center",
    justifyContent: "center",
    marginTop: Spacing.sm,
  },
  modalTitle: {
    fontFamily: Fonts.bold,
    fontSize: FontSizes.lg,
    color: Palette.white,
    textAlign: "center",
  },
  modalDesc: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.sm,
    color: Palette.base300,
    textAlign: "center",
    lineHeight: LineHeights.sm * 1.4,
  },
  modalLegend: {
    width: "100%",
    gap: Spacing.sm,
    backgroundColor: Palette.secondaryTint,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
  },
  modalLegendRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
  },
  modalLegendBox: {
    width: 20,
    height: 20,
    borderRadius: BorderRadius.sm,
  },
  modalLegendPercent: {
    fontFamily: Fonts.medium,
    fontSize: FontSizes.sm,
    color: Palette.white,
    width: 56,
  },
  modalLegendDesc: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.sm,
    color: Palette.base400,
    flex: 1,
  },
  modalExample: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.sm,
    color: Palette.base400,
    textAlign: "center",
    lineHeight: LineHeights.sm * 1.4,
  },
  modalTip: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.xs,
    color: Palette.base500,
    textAlign: "center",
  },
  modalGotIt: {
    width: "100%",
    backgroundColor: Palette.primary,
    borderRadius: BorderRadius.full,
    paddingVertical: Spacing.md,
    alignItems: "center",
  },
  modalGotItText: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.md,
    color: Palette.white,
  },
  mpOverlay: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(0,0,0,0.6)",
    padding: Spacing.lg,
  },
  mpCard: {
    backgroundColor: Palette.primaryShade1,
    borderRadius: BorderRadius.xl,
    padding: Spacing.lg,
    width: "100%",
    gap: Spacing.md,
  },
  mpYearRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  mpYearLabel: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.md,
    color: Palette.white,
  },
  mpMonthRow: {
    flexDirection: "row",
    gap: Spacing.xs,
  },
  mpMonthBtn: {
    flex: 1,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.md,
    alignItems: "center",
    backgroundColor: Palette.secondaryTint,
  },
  mpMonthBtnSelected: {
    backgroundColor: Palette.primary,
  },
  mpMonthText: {
    fontFamily: Fonts.medium,
    fontSize: FontSizes.sm,
    color: Palette.base300,
  },
  mpMonthTextSelected: {
    color: Palette.white,
    fontFamily: Fonts.semiBold,
  },
  mpMonthTextDisabled: {
    opacity: 0.35,
  },
});
