import { useEffect, useState } from "react";
import {
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { useTranslation } from "react-i18next";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Stack, useLocalSearchParams, useRouter } from "expo-router";

import { Ionicons } from "@expo/vector-icons";

import { ActivityHeatmap } from "@/components/activity-heatmap";
import { AlmsPlaces } from "@/components/alms/alms-places";
import { BottomSheet } from "@/components/bottom-sheet";
import { DailySummarySheet } from "@/components/daily-summary-sheet";
import { CATEGORY_IMAGES } from "@/components/goal-config/category-images";
import { HintedScrollView } from "@/components/more-below";
import { Appear, PressableScale } from "@/components/motion";
import { ProgressBar } from "@/components/progress-bar";
import { ThemedButton } from "@/components/themed-button";
import { ThemedText } from "@/components/themed-text";
import { VisitingPlans } from "@/components/visiting/visiting-plans";
import {
  BorderRadius,
  Fonts,
  FontSizes,
  Palette,
  Spacing,
} from "@/constants/theme";
import { useCategoryMonthlyActivity } from "@/hooks/use-activity";
import { useDailySummary } from "@/hooks/use-daily-summary";
import { useSetDeedCategoryPaused, useUserDeedConfigs } from "@/hooks/use-deed-configs";
import { useToday } from "@/hooks/use-today";
import { isCountGoal, money } from "@/lib/alms";
import { describeTarget } from "@/lib/goal-target";
import { alertChangeNotSaved } from "@/lib/log-error";


function GoalSwitcherSheet({
  visible,
  configs,
  currentId,
  onSelect,
  onClose,
}: Readonly<{
  visible: boolean;
  configs: { id: string; key: string; name: string }[];
  currentId: string;
  onSelect: (id: string, key: string) => void;
  onClose: () => void;
}>) {
  const { t } = useTranslation();

  return (
    <BottomSheet visible={visible} onClose={onClose} maxHeight="70%">
      <View style={styles.switcherContent}>
        <ThemedText style={styles.sheetTitle}>
          {t("goalDetail.switchGoal")}
        </ThemedText>
        <ScrollView showsVerticalScrollIndicator={false}>
          {configs.map((c) => {
            const isActive = c.id === currentId;
            return (
              <Pressable
                key={c.id}
                style={[styles.sheetRow, isActive && styles.sheetRowActive]}
                onPress={() => {
                  onSelect(c.id, c.key);
                  onClose();
                }}
              >
                <Image
                  source={CATEGORY_IMAGES[c.key]}
                  style={styles.sheetRowImage}
                />
                <ThemedText
                  style={[
                    styles.sheetRowLabel,
                    isActive && styles.sheetRowLabelActive,
                  ]}
                >
                  {c.name}
                </ThemedText>
                {isActive && (
                  <Ionicons
                    name="checkmark"
                    size={18}
                    color={Palette.primary}
                  />
                )}
              </Pressable>
            );
          })}
        </ScrollView>
      </View>
    </BottomSheet>
  );
}

// Module-level ref — lets the header button be a stable function (no inline arrow)
// without needing props. Safe because only one GoalDetailScreen is ever mounted at a time.
const goalMenuCallback = { current: undefined as (() => void) | undefined };

function GoalMenuButton() {
  return (
    <Pressable onPress={() => goalMenuCallback.current?.()} hitSlop={8}>
      <Ionicons name="ellipsis-vertical" size={20} color={Palette.white} />
    </Pressable>
  );
}

const renderGoalMenuButton = () => <GoalMenuButton />;

export default function GoalDetailScreen() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const { categoryId } = useLocalSearchParams<{ categoryId: string }>();

  const { data: configs } = useUserDeedConfigs();
  const config = configs?.find((c) => c.id === categoryId);
  const pauseMutation = useSetDeedCategoryPaused();
  const today = useToday();
  const { data: todaySummary } = useDailySummary(today);

  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth());
  const { data: activityData, isLoading: activityLoading, exemptDays } = useCategoryMonthlyActivity(config?.category_id.id, year, month);
  const [switcherVisible, setSwitcherVisible] = useState(false);
  const [summaryDate, setSummaryDate] = useState<string | null>(null);
  const [menuVisible, setMenuVisible] = useState(false);
  const insets = useSafeAreaInsets();

  useEffect(() => {
    goalMenuCallback.current = () => setMenuVisible(true);
    return () => { goalMenuCallback.current = undefined; };
  }, []);


  if (!config) return null;

  const categoryKey = config.category_id.key;
  const goalImage = CATEGORY_IMAGES[categoryKey];
  const progress = config.progress?.percentage ?? 0;
  const todayEntry = todaySummary?.categories.find((c) => c.category.id === config.category_id.id);
  const countGoal = config.isConfigured && isCountGoal(config.config);
  const notDueToday =
    config.isConfigured && !countGoal && !!todayEntry && !todayEntry.was_expected && todayEntry.status == null;
  const period = config.progress?.period ?? "month";
  const amount = config.progress?.amount;
  const logPath = `/(questionnaire)/${categoryId}?categoryKey=${categoryKey}` as const;

  const switcherItems = (configs ?? []).map((c) => ({
    id: c.id,
    key: c.category_id.key,
    name: t(`goals.${c.category_id.key}`),
  }));

  // The server's count: days the goal was due this month that have a log, exempt days included,
  // so a day logged at 0% counts and the number agrees with the percentage beside it.
  const daysLogged = config.progress ? config.progress.completed + config.progress.exempt : null;
  const daysLeft = config.progress?.remaining;
  const monthDays = config.progress && daysLeft != null ? config.progress.expected + daysLeft : null;
  const target = describeTarget(categoryKey, config.config, t, i18n.language);
  const isThisMonth = year === now.getFullYear() && month === now.getMonth();
  const recentDays = isThisMonth && !activityLoading
    ? Array.from({ length: Math.min(3, now.getDate()) }, (_, back) => {
        const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() - back);
        const key = [
          date.getFullYear(),
          String(date.getMonth() + 1).padStart(2, "0"),
          String(date.getDate()).padStart(2, "0"),
        ].join("-");
        const logged = !!activityData && key in activityData;
        const score = activityData?.[key] ?? 0;
        const exempt = !!exemptDays?.includes(key);
        const emptyKey = back === 0 ? "dashboard.groupNotYet" : "goalDetail.nothingLogged";
        return {
          key,
          score,
          label:
            back === 0
              ? t("dashboard.today")
              : date.toLocaleDateString(i18n.language, { weekday: "short", month: "short", day: "numeric" }),
          value: exempt
            ? t("dashboard.statusExempt")
            : logged
              ? `${Math.round(score * 100)}%`
              : t(emptyKey),
        };
      })
    : [];

  function handleEditConfig() {
    setMenuVisible(false);
    router.navigate({
      pathname: "/(goal-config)/[categoryId]",
      params: {
        categoryId: categoryId!,
        categoryKey,
        categoryName: config?.category_id.name,
        returnToGoalId: categoryId,
      },
    });
  }

  function handleGoalSwitch(id: string, key: string) {
    const selected = configs?.find((c) => c.id === id);
    if (selected?.isConfigured) {
      router.replace(`/(screens)/goal/${id}`);
    } else {
      router.navigate({
        pathname: "/(goal-config)/[categoryId]",
        params: {
          categoryId: id,
          categoryKey: key,
          categoryName: selected?.category_id.name ?? "",
          returnToGoalId: categoryId,
        },
      });
    }
  }

  return (
    <View style={styles.screen}>
      <Stack.Screen
        options={{ title: t(`goals.${categoryKey}`), headerRight: renderGoalMenuButton }}
      />

      <HintedScrollView
        style={styles.flex}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.goalCard}>
          <View style={styles.goalHead}>
            {goalImage ? (
              <Image source={goalImage} style={styles.goalImage} />
            ) : (
              <View style={[styles.goalImage, styles.goalImageFallback]} />
            )}
            <PressableScale
              style={styles.goalInfo}
              onPress={() => setSwitcherVisible(true)}
              accessibilityRole="button"
              accessibilityLabel={t("goalDetail.switchGoal")}
            >
              <View style={styles.goalNameRow}>
                <ThemedText style={styles.goalName} numberOfLines={1}>{t(`goals.${categoryKey}`)}</ThemedText>
                <Ionicons name="chevron-down" size={16} color={Palette.base400} />
              </View>
              {target ? <ThemedText style={styles.muted} numberOfLines={2}>{target}</ThemedText> : null}
            </PressableScale>
            <Pressable onPress={handleEditConfig} hitSlop={10} accessibilityRole="button">
              <ThemedText style={styles.link}>{t("goalDetail.changeTarget")}</ThemedText>
            </Pressable>
          </View>

          <View style={styles.goalDivider} />

          <View style={styles.goalStats}>
            <View style={styles.pctRow}>
              <ThemedText style={styles.bigPct}>
                {countGoal
                  ? t("goals.countOf", { done: config.progress?.completed ?? 0, total: config.progress?.expected ?? 0 })
                  : `${progress}%`}
              </ThemedText>
              <ThemedText style={styles.muted}>
                {countGoal
                  ? t(`alms.this_${period}`)
                  : t(monthDays == null ? "goalDetail.thisMonth" : "goalDetail.soFarThisMonth")}
              </ThemedText>
            </View>
            {countGoal ? (
              daysLeft ? (
                <ThemedText style={styles.muted}>{t("goalDetail.monthLeft", { left: daysLeft })}</ThemedText>
              ) : null
            ) : daysLogged == null ? null : monthDays == null ? (
              <ThemedText style={styles.muted}>{t("stats.daysLogged", { count: daysLogged })}</ThemedText>
            ) : (
              <View style={styles.monthCount}>
                <ThemedText style={styles.muted}>
                  {t("goalDetail.monthDays", { done: daysLogged, total: monthDays })}
                </ThemedText>
                {daysLeft ? (
                  <ThemedText style={styles.muted}>{t("goalDetail.monthLeft", { left: daysLeft })}</ThemedText>
                ) : null}
              </View>
            )}
          </View>
          <ProgressBar progress={progress} height={6} fillColor={Palette.primaryShade3} />
          {amount ? (
            <>
              <View style={styles.goalDivider} />
              <View style={styles.goalStats}>
                <View style={styles.pctRow}>
                  <ThemedText style={styles.amountGiven}>{money(amount.given, amount.currency, i18n.language)}</ThemedText>
                  <ThemedText style={styles.muted}>
                    {t("alms.ofAmount", { amount: money(amount.target, amount.currency, i18n.language) })}
                  </ThemedText>
                </View>
                <ThemedText style={styles.muted}>{t(`alms.this_${amount.period}`)}</ThemedText>
              </View>
              <ProgressBar
                progress={Math.min(100, Math.round((amount.given / amount.target) * 100))}
                height={6}
                fillColor={Palette.accent}
              />
            </>
          ) : null}
        </View>

        {categoryKey === "almsGiving" && config.isConfigured ? (
          <AlmsPlaces onGiven={(recipientId) => router.push(`${logPath}&recipientId=${recipientId}`)} />
        ) : null}

        {categoryKey === "visitation" && config.isConfigured ? <VisitingPlans /> : null}

        <Appear index={1}>
          <ThemedText style={styles.sectionLabel}>{t("goalDetail.days")}</ThemedText>
          <ActivityHeatmap
            data={activityData}
            year={year}
            month={month}
            onMonthChange={(y, m) => {
              setYear(y);
              setMonth(m);
            }}
            onCellPress={setSummaryDate}
            isLoading={activityLoading}
            showLegend
          />
        </Appear>

        {recentDays.length > 0 ? (
          <View>
            <ThemedText style={styles.sectionLabel}>{t("goalDetail.recentDays")}</ThemedText>
            {recentDays.map((day, index) => (
              <Pressable
                key={day.key}
                style={[styles.dayRow, index > 0 && styles.dayRowBorder]}
                onPress={() => setSummaryDate(day.key)}
                accessibilityRole="button"
              >
                <ThemedText style={styles.rowKey}>{day.label}</ThemedText>
                <ThemedText style={[styles.rowVal, day.score === 0 && styles.rowValMuted]}>{day.value}</ThemedText>
              </Pressable>
            ))}
          </View>
        ) : null}
      </HintedScrollView>

      {/* Sticky footer */}
      <View style={styles.footer}>
        {config.paused_at ? (
          <>
            <ThemedText style={styles.pausedNote}>{t("goals.pausedNotice")}</ThemedText>
            <ThemedButton
              label={t("goals.resumeGoal")}
              loading={pauseMutation.isPending}
              onPress={() =>
                pauseMutation.mutate(
                  { categoryId: config.category_id.id, paused: false },
                  { onError: alertChangeNotSaved },
                )
              }
              fullWidth
            />
          </>
        ) : notDueToday ? (
          <>
            <ThemedText style={styles.pausedNote}>{t("goalDetail.notDueNote")}</ThemedText>
            <ThemedButton
              label={t("goalDetail.logAnotherDay")}
              variant="secondary"
              onPress={() => router.push(`/(questionnaire)/${categoryId}?categoryKey=${categoryKey}`)}
              fullWidth
            />
          </>
        ) : (
          <ThemedButton
            label={t(!config.isConfigured ? "goals.setUp" : categoryKey === "visitation" ? "visiting.log.madeVisit" : "goalDetail.logToday")}
            onPress={() =>
              config.isConfigured
                ? router.push(`/(questionnaire)/${categoryId}?categoryKey=${categoryKey}`)
                : handleEditConfig()
            }
            fullWidth
          />
        )}
      </View>

      <DailySummarySheet
        visible={!!summaryDate}
        date={summaryDate}
        filterCategoryId={config.category_id.id}
        onClose={() => setSummaryDate(null)}
      />
      <GoalSwitcherSheet
        visible={switcherVisible}
        configs={switcherItems}
        currentId={categoryId ?? ""}
        onSelect={(id, key) => handleGoalSwitch(id, key)}
        onClose={() => setSwitcherVisible(false)}
      />

      <Modal
        visible={menuVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setMenuVisible(false)}
      >
        <Pressable style={styles.menuBackdrop} onPress={() => setMenuVisible(false)}>
          <View style={[styles.menuCard, { top: insets.top + 52 }]}>
            <Pressable style={styles.menuItem} onPress={handleEditConfig}>
              <Ionicons name="settings-outline" size={15} color={Palette.base300} />
              <ThemedText style={styles.menuItemText}>{t("goalDetail.editConfig")}</ThemedText>
            </Pressable>
          </View>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  goalCard: {
    backgroundColor: Palette.primaryShade1,
    borderRadius: BorderRadius.xl,
    padding: Spacing.md,
    gap: Spacing.sm + 4,
  },
  goalHead: { flexDirection: "row", alignItems: "center", gap: Spacing.md },
  goalImage: { width: 44, height: 44, borderRadius: BorderRadius.full },
  goalImageFallback: { backgroundColor: Palette.secondaryTint },
  goalInfo: { flex: 1, gap: 2 },
  goalNameRow: { flexDirection: "row", alignItems: "center", gap: Spacing.xs },
  goalName: { flexShrink: 1, fontFamily: Fonts.semiBold, fontSize: FontSizes.md, lineHeight: 22, color: Palette.white },
  goalDivider: { height: StyleSheet.hairlineWidth, backgroundColor: Palette.base700 },
  goalStats: { flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", gap: Spacing.sm },
  monthCount: { alignItems: "flex-end" },
  pctRow: { flexDirection: "row", alignItems: "baseline", gap: Spacing.sm },
  bigPct: { fontFamily: Fonts.bold, fontSize: 28, lineHeight: 34, color: Palette.white },
  amountGiven: { fontFamily: Fonts.bold, fontSize: FontSizes.lg, lineHeight: 26, color: Palette.white },
  muted: { fontFamily: Fonts.regular, fontSize: FontSizes.xs, lineHeight: 16, color: Palette.base400 },
  sectionLabel: {
    fontFamily: Fonts.medium,
    fontSize: FontSizes.xs,
    letterSpacing: 0.6,
    textTransform: "uppercase",
    color: Palette.base400,
    marginBottom: Spacing.sm,
  },
  link: { fontFamily: Fonts.medium, fontSize: FontSizes.sm, color: Palette.primaryShade3 },
  dayRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: Spacing.sm + 2,
  },
  dayRowBorder: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: Palette.base700 },
  rowKey: { fontFamily: Fonts.regular, fontSize: FontSizes.sm, color: Palette.base400 },
  rowVal: { fontFamily: Fonts.semiBold, fontSize: FontSizes.sm, color: Palette.white },
  rowValMuted: { fontFamily: Fonts.regular, color: Palette.base400 },
  flex: { flex: 1 },
  screen: {
    flex: 1,
    backgroundColor: Palette.background,
  },
  content: {
    padding: Spacing.lg,
    paddingBottom: 100,
    gap: Spacing.lg,
  },



  pausedNote: { fontFamily: Fonts.regular, fontSize: FontSizes.sm, color: Palette.base500, textAlign: "center", marginBottom: Spacing.sm },
  footer: {
    padding: Spacing.lg,
    backgroundColor: Palette.background,
  },

  switcherContent: {
    paddingHorizontal: Spacing.lg,
    gap: Spacing.sm,
  },
  sheetTitle: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.md,
    color: Palette.white,
    marginBottom: Spacing.xs,
  },
  sheetRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.md,
    paddingHorizontal: Spacing.sm,
  },
  sheetRowActive: {
    backgroundColor: Palette.background,
  },
  sheetRowImage: {
    width: 40,
    height: 40,
    borderRadius: BorderRadius.sm,
  },
  sheetRowLabel: {
    flex: 1,
    fontFamily: Fonts.regular,
    fontSize: FontSizes.sm,
    color: Palette.base400,
  },
  sheetRowLabelActive: {
    fontFamily: Fonts.semiBold,
    color: Palette.white,
  },

  menuBackdrop: {
    flex: 1,
  },
  menuCard: {
    position: "absolute",
    right: Spacing.md,
    backgroundColor: Palette.primaryShade1,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Palette.base700,
    minWidth: 160,
    elevation: 8,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
  },
  menuItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm + 2,
  },
  menuItemText: {
    fontFamily: Fonts.medium,
    fontSize: FontSizes.sm,
    color: Palette.white,
  },
});
