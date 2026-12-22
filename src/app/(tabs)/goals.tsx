import { useCallback, useState } from "react";
import {
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { useTranslation } from "react-i18next";
import { SafeAreaView } from "react-native-safe-area-context";

import { Image } from "expo-image";
import { useRouter } from "expo-router";

import { Ionicons } from "@expo/vector-icons";

import { CATEGORY_IMAGES } from "@/components/goal-config/category-images";
import { AddGoalSheet } from "@/components/goals/add-goal-sheet";
import { ManageGoalSheet } from "@/components/goals/manage-goal-sheet";
import { RemoveGoalDialog } from "@/components/goals/remove-goal-dialog";
import { Appear, PressableScale, Skeleton } from "@/components/motion";
import { ProgressBar } from "@/components/progress-bar";
import { ThemedButton } from "@/components/themed-button";
import { ThemedText } from "@/components/themed-text";
import {
  BorderRadius,
  BottomTabInset,
  Fonts,
  FontSizes,
  Palette,
  Spacing,
} from "@/constants/theme";
import { useJoinedChallenges } from "@/hooks/use-challenges";
import { useDailySummary } from "@/hooks/use-daily-summary";
import { useDeedCategories } from "@/hooks/use-deed-categories";
import {
  useAddDeedCategories,
  useRemoveDeedCategory,
  useSetDeedCategoryPaused,
  useUserDeedConfigs,
} from "@/hooks/use-deed-configs";
import { usePullRefresh } from "@/hooks/use-pull-refresh";
import { CONFIGURABLE_GOALS, describeTarget } from "@/lib/goal-target";
import { toHijri } from "@/lib/hijri";
import { alertChangeNotSaved } from "@/lib/log-error";
import type { UserDeedConfig } from "@/types/deed";

function todayKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export default function GoalsScreen() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const { data: configs = [], isLoading, isError, refetch } = useUserDeedConfigs();
  const { data: summary, refetch: refetchSummary } = useDailySummary(todayKey());
  const { data: allCategories = [] } = useDeedCategories();

  const removeMutation = useRemoveDeedCategory();
  const addMutation = useAddDeedCategories();
  const pauseMutation = useSetDeedCategoryPaused();

  const [managing, setManaging] = useState<UserDeedConfig | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [addingGoal, setAddingGoal] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const activeIds = new Set(configs.map((c) => c.category_id.id));
  const { data: runningChallenges = [], refetch: refetchChallenges } = useJoinedChallenges("in_progress");
  const pull = usePullRefresh(
    useCallback(
      () => Promise.all([refetch(), refetchSummary(), refetchChallenges()]),
      [refetch, refetchSummary, refetchChallenges],
    ),
  );
  const challengeTitles = runningChallenges
    .filter((c) => c.deed_category.id === managing?.category_id.id)
    .map((c) => c.title);

  function openManage(config: UserDeedConfig) {
    setManaging(config);
    setConfirming(false);
  }

  function closeAll() {
    setManaging(null);
    setConfirming(false);
  }

  function openAddGoal() {
    setSelectedIds(new Set());
    setAddingGoal(true);
  }

  function toggleCategory(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function handleEdit() {
    if (!managing) return;
    closeAll();
    router.push({
      pathname: "/(goal-config)/[categoryId]",
      params: {
        categoryId: managing.id,
        categoryKey: managing.category_id.key,
        categoryName: managing.category_id.name,
      },
    });
  }

  async function handleRemove() {
    if (!managing) return;
    try {
      await removeMutation.mutateAsync(managing.category_id.id);
      closeAll();
    } catch (error) {
      alertChangeNotSaved(error);
    }
  }

  function handleTogglePause() {
    if (!managing) return;
    if (managing.paused_at || challengeTitles.length === 0) {
      togglePause();
      return;
    }
    Alert.alert(
      t("goals.pauseGoalTitle"),
      t("goals.pauseGoalChallenge", { titles: challengeTitles.join(", ") }),
      [
        { text: t("common.cancel"), style: "cancel" },
        { text: t("goals.pauseGoal"), onPress: togglePause },
      ],
    );
  }

  async function togglePause() {
    if (!managing) return;
    try {
      await pauseMutation.mutateAsync({
        categoryId: managing.category_id.id,
        paused: !managing.paused_at,
      });
      closeAll();
    } catch (error) {
      alertChangeNotSaved(error);
    }
  }

  async function handleAddGoals() {
    if (selectedIds.size === 0) return;
    try {
      await addMutation.mutateAsync([...selectedIds]);
      setAddingGoal(false);
      setSelectedIds(new Set());
    } catch (error) {
      alertChangeNotSaved(error);
    }
  }

  const openSetup = (config: UserDeedConfig) =>
    router.push({
      pathname: "/(goal-config)/[categoryId]",
      params: {
        categoryId: config.id,
        categoryKey: config.category_id.key,
        categoryName: config.category_id.name,
      },
    });

  const today = new Date();
  const hijri = toHijri(today);
  const weekday = today.toLocaleDateString(i18n.language, { weekday: "long" });
  const todayByGoal = new Map((summary?.categories ?? []).map((c) => [c.category.id, c]));
  const active = configs.filter((c) => c.isConfigured);
  const pending = configs.filter((c) => !c.isConfigured);
  const dueToday = active.filter((c) => !c.paused_at && todayByGoal.get(c.category_id.id)?.was_expected);
  const loggedToday = dueToday.filter((c) => todayByGoal.get(c.category_id.id)?.status != null);

  return (
    <SafeAreaView style={styles.root} edges={["top"]}>
      <View style={styles.header}>
        <View>
          <ThemedText style={styles.headerTitle}>{t("goals.title")}</ThemedText>
          <ThemedText style={styles.muted}>
            {weekday} · {hijri.day} {t(`calendar.hijriMonths.${hijri.month}`)} {hijri.year}
          </ThemedText>
        </View>
        <Pressable onPress={openAddGoal} hitSlop={8} style={styles.addBtn} accessibilityRole="button" accessibilityLabel={t("goals.addGoal")}>
          <Ionicons name="add" size={22} color={Palette.white} />
        </Pressable>
      </View>

      {isLoading ? (
        <View style={[styles.scrollContent, styles.skeletons]}>
          <Skeleton height={64} radius={BorderRadius.lg} />
          <Skeleton height={16} width={110} />
          <Skeleton height={56} />
          <Skeleton height={56} />
          <Skeleton height={56} />
        </View>
      ) : (
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: BottomTabInset + Spacing.xl },
          ]}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl {...pull} tintColor={Palette.white} />}
        >
          {isError && configs.length === 0 ? (
            <View style={styles.notice}>
              <ThemedText style={styles.noticeText}>{t("goals.loadError")}</ThemedText>
              <ThemedButton label={t("common.retry")} variant="secondary" onPress={() => refetch()} />
            </View>
          ) : null}
          {!isError && configs.length === 0 ? (
            <View style={styles.notice}>
              <ThemedText style={styles.noticeText}>{t("goals.empty")}</ThemedText>
              <ThemedButton label={t("goals.addGoal")} onPress={openAddGoal} />
            </View>
          ) : null}

          {summary && dueToday.length > 0 ? (
            <Appear style={styles.todayCard}>
              <View>
                <ThemedText style={styles.todayCount}>
                  {t("goals.countOf", { done: loggedToday.length, total: dueToday.length })}
                </ThemedText>
                <ThemedText style={styles.muted}>{t("goals.dueToday")}</ThemedText>
              </View>
              <View style={styles.flex}>
                <ProgressBar
                  progress={Math.round((loggedToday.length / dueToday.length) * 100)}
                  height={6}
                  fillColor={Palette.primaryShade3}
                />
              </View>
            </Appear>
          ) : null}

          {active.length > 0 ? (
            <Appear index={1}>
              <ThemedText style={styles.sectionLabel}>{t("goals.yourGoals")}</ThemedText>
              {active.map((config, index) => {
                const key = config.category_id.key;
                const day = todayByGoal.get(config.category_id.id);
                const logged = day?.status != null;
                const paused = !!config.paused_at;
                const notDue = paused || (!!day && !day.was_expected && !logged);
                const pct = config.progress?.percentage ?? 0;
                const target = describeTarget(key, config.config, t, i18n.language);
                return (
                  <PressableScale
                    key={config.id}
                    scaleTo={0.985}
                    style={({ pressed }) => [styles.row, index > 0 && styles.rowBorder, pressed && styles.pressed]}
                    onPress={() => router.push(`/(screens)/goal/${config.id}`)}
                    accessibilityRole="button"
                  >
                    <Image source={CATEGORY_IMAGES[key]} style={styles.rowImage} />
                    <View style={styles.rowMain}>
                      <ThemedText style={styles.rowName} numberOfLines={1}>{t(`goals.${key}`)}</ThemedText>
                      <ThemedText style={styles.muted} numberOfLines={1}>
                        {[target, paused ? t("goals.paused") : notDue ? t("goals.notDueToday") : null].filter(Boolean).join(" · ")}
                      </ThemedText>
                      <View style={styles.rowProgress}>
                        <View style={styles.flex}>
                          <ProgressBar progress={pct} height={4} fillColor={Palette.primaryShade3} />
                        </View>
                        <ThemedText style={styles.rowPct}>{pct}%</ThemedText>
                      </View>
                    </View>
                    {logged && !paused ? (
                      <View style={[styles.pill, styles.pillDone]}>
                        <Ionicons name="checkmark" size={12} color={Palette.primaryShade3} />
                        <ThemedText style={styles.pillDoneText}>{t("dashboard.today")}</ThemedText>
                      </View>
                    ) : null}
                    {!logged && !notDue ? (
                      <Pressable
                        style={[styles.pill, styles.pillLog]}
                        hitSlop={6}
                        onPress={() => router.push(`/(questionnaire)/${config.id}?categoryKey=${key}`)}
                        accessibilityRole="button"
                      >
                        <ThemedText style={styles.pillLogText}>{t("goals.log")}</ThemedText>
                      </Pressable>
                    ) : null}
                    <Pressable hitSlop={10} onPress={() => openManage(config)} accessibilityRole="button" accessibilityLabel={t("goals.manageGoal")}>
                      <Ionicons name="ellipsis-vertical" size={16} color={Palette.base500} />
                    </Pressable>
                  </PressableScale>
                );
              })}
            </Appear>
          ) : null}

          {pending.length > 0 ? (
            <Appear index={2}>
              <ThemedText style={styles.sectionLabel}>{t("goals.notSetUp")}</ThemedText>
              {pending.map((config, index) => {
                const key = config.category_id.key;
                const canSetUp = CONFIGURABLE_GOALS.includes(key);
                return (
                  <PressableScale
                    key={config.id}
                    scaleTo={0.985}
                    style={({ pressed }) => [styles.row, index > 0 && styles.rowBorder, pressed && styles.pressed]}
                    onPress={() => openSetup(config)}
                    accessibilityRole="button"
                  >
                    <Image source={CATEGORY_IMAGES[key]} style={styles.rowImage} />
                    <ThemedText style={[styles.rowName, styles.flex]} numberOfLines={1}>{t(`goals.${key}`)}</ThemedText>
                    <ThemedText style={canSetUp ? styles.link : styles.muted}>
                      {t(canSetUp ? "goals.setUp" : "goals.comingSoon")}
                    </ThemedText>
                    <Pressable hitSlop={10} onPress={() => openManage(config)} accessibilityRole="button" accessibilityLabel={t("goals.manageGoal")}>
                      <Ionicons name="ellipsis-vertical" size={16} color={Palette.base500} />
                    </Pressable>
                  </PressableScale>
                );
              })}
            </Appear>
          ) : null}
        </ScrollView>
      )}

      <ManageGoalSheet
        visible={!!managing && !confirming}
        onClose={closeAll}
        onEdit={handleEdit}
        onRequestRemove={() => setConfirming(true)}
        paused={!!managing?.paused_at}
        onTogglePause={managing?.isConfigured ? handleTogglePause : undefined}
        isPausePending={pauseMutation.isPending}
      />

      <RemoveGoalDialog
        visible={confirming}
        onClose={closeAll}
        onRemove={handleRemove}
        isPending={removeMutation.isPending}
        challengeTitles={challengeTitles}
      />

      <AddGoalSheet
        visible={addingGoal}
        onClose={() => setAddingGoal(false)}
        allCategories={allCategories}
        activeIds={activeIds}
        selectedIds={selectedIds}
        onToggle={toggleCategory}
        onConfirm={handleAddGoals}
        isPending={addMutation.isPending}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Palette.background },
  flex: { flex: 1 },
  pressed: { opacity: 0.7 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.md,
  },
  headerTitle: { fontFamily: Fonts.bold, fontSize: FontSizes.xl, lineHeight: 30, color: Palette.white },
  muted: { fontFamily: Fonts.regular, fontSize: FontSizes.xs, lineHeight: 16, color: Palette.base400 },
  addBtn: {
    width: 36,
    height: 36,
    borderRadius: BorderRadius.full,
    backgroundColor: Palette.primaryShade1,
    alignItems: "center",
    justifyContent: "center",
  },
  scroll: { flex: 1 },
  scrollContent: { paddingHorizontal: Spacing.lg, gap: Spacing.lg },
  skeletons: { paddingTop: Spacing.sm },
  notice: { alignItems: "center", gap: Spacing.md, paddingVertical: Spacing.xl },
  noticeText: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.sm,
    color: Palette.base400,
    textAlign: "center",
  },
  todayCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.md,
    backgroundColor: Palette.primaryShade1,
    borderRadius: BorderRadius.xl,
    padding: Spacing.md,
  },
  todayCount: { fontFamily: Fonts.bold, fontSize: 28, lineHeight: 34, color: Palette.white },
  sectionLabel: {
    fontFamily: Fonts.medium,
    fontSize: FontSizes.xs,
    letterSpacing: 0.6,
    textTransform: "uppercase",
    color: Palette.base400,
  },
  row: { flexDirection: "row", alignItems: "center", gap: Spacing.sm + 4, paddingVertical: Spacing.sm + 4 },
  rowBorder: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: Palette.base700 },
  rowImage: { width: 44, height: 44, borderRadius: BorderRadius.md },
  rowMain: { flex: 1, gap: 2 },
  rowName: { fontFamily: Fonts.semiBold, fontSize: 15, lineHeight: 20, color: Palette.white },
  rowProgress: { flexDirection: "row", alignItems: "center", gap: Spacing.sm, marginTop: 4 },
  rowPct: { fontFamily: Fonts.medium, fontSize: FontSizes.xs, lineHeight: 16, color: Palette.base300, minWidth: 30, textAlign: "right" },
  pill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    borderRadius: BorderRadius.full,
    paddingHorizontal: Spacing.sm + 4,
    paddingVertical: Spacing.xs + 1,
  },
  pillLog: { backgroundColor: Palette.primary },
  pillLogText: { fontFamily: Fonts.semiBold, fontSize: FontSizes.xs, color: Palette.white },
  pillDone: { backgroundColor: Palette.secondaryTint },
  pillDoneText: { fontFamily: Fonts.semiBold, fontSize: FontSizes.xs, color: Palette.primaryShade3 },
  link: { fontFamily: Fonts.semiBold, fontSize: FontSizes.xs, color: Palette.primaryShade3 },
});
