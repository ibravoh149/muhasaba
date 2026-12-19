import {
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { useTranslation } from "react-i18next";

import { Image } from "expo-image";

import { Ionicons } from "@expo/vector-icons";

import { CATEGORY_IMAGES } from "@/components/goal-config/category-images";
import { PressableScale, Skeleton } from "@/components/motion";
import { ProgressBar } from "@/components/progress-bar";
import { ThemedButton } from "@/components/themed-button";
import { ThemedText } from "@/components/themed-text";
import {
  BorderRadius,
  Fonts,
  FontSizes,
  LineHeights,
  Palette,
  Spacing,
} from "@/constants/theme";
import { useDailySummary } from "@/hooks/use-daily-summary";
import { flipInRtl } from "@/lib/rtl";
import type { UserDeedConfig } from "@/types/deed";

export function GoalCard({
  config,
  onPress,
  onManage,
  width,
}: Readonly<{
  config: UserDeedConfig;
  onPress: () => void;
  onManage?: () => void;
  width?: number;
}>) {
  const { t } = useTranslation();
  const key = config.category_id.key;
  const goalImage = CATEGORY_IMAGES[key];

  return (
    <PressableScale
      style={({ pressed }) => [
        styles.goalCard,
        width ? { width } : undefined,
        pressed && styles.pressed,
      ]}
      onPress={onPress}
    >
      {goalImage ? (
        <Image source={goalImage} style={styles.goalImage} />
      ) : (
        <View style={[styles.goalImage, styles.goalImagePlaceholder]} />
      )}
      <View style={styles.goalContent}>
        <View style={styles.goalMain}>
          <View style={styles.goalNameRow}>
            <ThemedText style={styles.goalName} numberOfLines={2}>
              {t(`goals.${key}`)}
            </ThemedText>
            {onManage && (
              <Pressable
                onPress={onManage}
                hitSlop={8}
                style={styles.menuButton}
              >
                <Ionicons
                  name="ellipsis-vertical"
                  size={18}
                  color={Palette.base500}
                />
              </Pressable>
            )}
          </View>
          {config.isConfigured ? (
            <>
              <ThemedText style={styles.progressText}>
                {t("dashboard.progressThisMonth", {
                  pct: config.progress?.percentage ?? 0,
                })}
              </ThemedText>
              <ProgressBar progress={config.progress?.percentage ?? 0} />
            </>
          ) : (
            <View style={styles.configureRow}>
              <ThemedText style={styles.goalHint} numberOfLines={1}>
                {t("dashboard.notConfigured")}
              </ThemedText>
              <View style={styles.configureBadge}>
                <ThemedText style={styles.configureBadgeText}>
                  {t("dashboard.configure")}
                </ThemedText>
                <Ionicons
                  name="chevron-forward"
                  size={11}
                  color={Palette.primary}
                  style={flipInRtl}
                />
              </View>
            </View>
          )}
        </View>
        {!!config.isConfigured && (
          <ThemedText style={styles.goalHint} numberOfLines={1}>
            {t("dashboard.tapToUpdate")}
          </ThemedText>
        )}
      </View>
    </PressableScale>
  );
}

function todayKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function TodayGoals({
  configs,
  onOpen,
  onLog,
  onViewAll,
}: Readonly<{
  configs: UserDeedConfig[];
  onOpen: (config: UserDeedConfig) => void;
  onLog: (config: UserDeedConfig) => void;
  onViewAll?: () => void;
}>) {
  const { t } = useTranslation();
  const { data: summary } = useDailySummary(todayKey());
  const byGoal = new Map((summary?.categories ?? []).map((c) => [c.category.id, c]));
  const active = configs.filter((c) => c.isConfigured);
  const isLogged = (c: UserDeedConfig) => byGoal.get(c.category_id.id)?.status != null;
  const due = summary ? active.filter((c) => byGoal.get(c.category_id.id)?.was_expected) : active;
  const logged = due.filter(isLogged);
  const ordered = [...due.filter((c) => !isLogged(c)), ...logged];

  return (
    <View>
      <View style={styles.sectionHeader}>
        <ThemedText style={styles.sectionLabel}>{t("dashboard.today")}</ThemedText>
        {onViewAll && (
          <Pressable style={styles.viewAllRow} onPress={onViewAll} hitSlop={8} accessibilityRole="button">
            <ThemedText style={styles.allGoalsText}>{t("dashboard.allGoals")}</ThemedText>
            <Ionicons name="chevron-forward" size={12} color={Palette.primaryShade3} style={flipInRtl} />
          </Pressable>
        )}
      </View>

      <View style={styles.todayCard}>
        {summary && due.length > 0 ? (
          <View style={styles.todaySummary}>
            <ThemedText style={styles.todayCount}>
              {t("goals.countOf", { done: logged.length, total: due.length })}
            </ThemedText>
            <ThemedText style={styles.goalHint}>{t("goals.loggedToday")}</ThemedText>
            <View style={styles.todayBar}>
              <ProgressBar
                progress={Math.round((logged.length / due.length) * 100)}
                height={5}
                fillColor={Palette.primaryShade3}
              />
            </View>
          </View>
        ) : null}
        {summary && due.length === 0 ? (
          <ThemedText style={styles.goalHint}>{t("dashboard.nothingDueToday")}</ThemedText>
        ) : (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.chipScroll}
            contentContainerStyle={styles.chipContent}
          >
            {ordered.map((config) => {
              const key = config.category_id.key;
              const done = isLogged(config);
              return (
                <PressableScale
                  key={config.id}
                  style={({ pressed }) => [styles.chip, done && styles.chipDone, pressed && styles.pressed]}
                  onPress={() => (done ? onOpen(config) : onLog(config))}
                  accessibilityRole="button"
                >
                  <Image source={CATEGORY_IMAGES[key]} style={styles.chipImage} />
                  <ThemedText style={[styles.chipName, done && styles.chipNameDone]} numberOfLines={1}>
                    {t(`goals.${key}`)}
                  </ThemedText>
                  <ThemedText style={styles.chipPct}>{config.progress?.percentage ?? 0}%</ThemedText>
                  {done ? <Ionicons name="checkmark" size={14} color={Palette.primaryShade3} /> : null}
                </PressableScale>
              );
            })}
          </ScrollView>
        )}
      </View>
    </View>
  );
}

function EmptyState({ onSetGoals }: Readonly<{ onSetGoals: () => void }>) {
  const { t } = useTranslation();
  return (
    <View style={styles.emptyCard}>
      <ThemedText style={styles.emptyTitle}>
        {t("dashboard.startIntention")}
      </ThemedText>
      <ThemedText style={styles.emptySubtitle}>
        {t("dashboard.startIntentionSubtitle")}
      </ThemedText>
      <ThemedButton label={t("dashboard.setGoals")} onPress={onSetGoals} />
    </View>
  );
}

export function GoalsList({
  configs,
  isLoading,
  horizontal,
  onNavigate,
  onLog,
  onViewAll,
}: Readonly<{
  configs: UserDeedConfig[];
  isLoading: boolean;
  horizontal?: boolean;
  onNavigate: (config: UserDeedConfig) => void;
  onLog: (config: UserDeedConfig) => void;
  onViewAll?: () => void;
}>) {
  const { t } = useTranslation();
  const MAX_VISIBLE_CARDS = 3;

  if (isLoading) {
    return (
      <View style={styles.goalsList}>
        <Skeleton height={20} width={96} />
        <Skeleton height={132} radius={BorderRadius.lg} />
      </View>
    );
  }

  const allUnconfigured = configs.every((c) => !c.isConfigured);
  if (allUnconfigured) {
    const first = configs.find((c) => !c.isConfigured) ?? configs[0];
    return <EmptyState onSetGoals={() => first && onNavigate(first)} />;
  }

  const cardPress = (config: UserDeedConfig) => {
    onNavigate(config);
  };

  if (horizontal) {
    return <TodayGoals configs={configs} onOpen={onNavigate} onLog={onLog} onViewAll={onViewAll} />;
  }

  return (
    <View style={styles.goalsList}>
      {configs.slice(0, MAX_VISIBLE_CARDS).map((config) => (
        <GoalCard
          key={config.id}
          config={config}
          onPress={() => cardPress(config)}
        />
      ))}
      {configs.length > MAX_VISIBLE_CARDS && (
        <Pressable
          style={[styles.viewAllRow, { alignSelf: "center" }]}
          onPress={onViewAll}
        >
          <ThemedText style={styles.viewAllText}>
            {t("dashboard.allGoodDeeds")}
          </ThemedText>
          <Ionicons
            name="chevron-forward"
            size={12}
            color={Palette.base400}
            style={flipInRtl}
          />
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  goalCard: {
    backgroundColor: Palette.primaryShade1,
    borderRadius: BorderRadius.lg,
    padding: Spacing.sm,
    flexDirection: "row",
    alignItems: "flex-start",
    gap: Spacing.sm,
  },
  pressed: {
    opacity: 0.75,
  },
  goalImage: {
    width: 72,
    height: 72,
    borderRadius: BorderRadius.md,
  },
  goalImagePlaceholder: {
    backgroundColor: Palette.base700,
    borderRadius: BorderRadius.md,
  },
  goalContent: {
    flex: 1,
    gap: 4,
  },
  goalMain: {
    gap: 6,
  },
  goalNameRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: Spacing.xs,
  },
  menuButton: {
    padding: 2,
  },
  goalName: {
    flex: 1,
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.sm,
    color: Palette.white,
  },
  progressText: {
    fontFamily: Fonts.medium,
    fontSize: FontSizes.xs,
    color: Palette.base400,
  },
  goalHint: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.xs,
    color: Palette.base400,
  },
  configureRow: {
    flexDirection: "column",
    alignItems: "flex-start",
    gap: 6,
  },
  configureBadge: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-end",
    gap: 2,
    backgroundColor: Palette.secondaryTint,
    borderRadius: BorderRadius.full,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
  },
  configureBadgeText: {
    fontFamily: Fonts.bold,
    fontSize: FontSizes.xs,
    color: Palette.primary,
  },
  goalsList: {
    gap: Spacing.sm,
  },
  sectionLabel: {
    fontFamily: Fonts.medium,
    fontSize: FontSizes.xs,
    letterSpacing: 0.6,
    textTransform: "uppercase",
    color: Palette.base400,
  },
  allGoalsText: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.xs,
    color: Palette.primaryShade3,
  },
  todayCard: {
    backgroundColor: Palette.primaryShade1,
    borderRadius: BorderRadius.lg,
    paddingHorizontal: Spacing.md - 2,
    paddingVertical: Spacing.sm + 4,
    gap: Spacing.sm + 2,
  },
  todaySummary: { flexDirection: "row", alignItems: "center", gap: Spacing.xs + 2 },
  todayCount: { fontFamily: Fonts.bold, fontSize: FontSizes.lg, lineHeight: 24, color: Palette.white },
  todayBar: { flex: 1, marginLeft: Spacing.sm },
  chipScroll: { marginHorizontal: -(Spacing.md - 2) },
  chipContent: { paddingHorizontal: Spacing.md - 2, gap: Spacing.sm },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.xs + 2,
    maxWidth: 220,
    backgroundColor: Palette.secondaryTint,
    borderRadius: BorderRadius.full,
    borderWidth: 1,
    borderColor: "transparent",
    paddingLeft: 5,
    paddingRight: Spacing.sm + 4,
    paddingVertical: 5,
  },
  chipDone: { backgroundColor: "transparent", borderColor: Palette.base700 },
  chipImage: { width: 26, height: 26, borderRadius: BorderRadius.full },
  chipName: { flexShrink: 1, fontFamily: Fonts.semiBold, fontSize: FontSizes.xs, color: Palette.white },
  chipNameDone: { color: Palette.primaryShade3 },
  chipPct: { fontFamily: Fonts.regular, fontSize: FontSizes.xs, color: Palette.base400 },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: Spacing.sm,
  },
  viewAllRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  viewAllText: {
    fontFamily: Fonts.medium,
    fontSize: FontSizes.xxs,
    color: Palette.base400,
  },
  emptyCard: {
    backgroundColor: Palette.primaryShade1,
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
    alignItems: "center",
    gap: Spacing.md,
  },
  emptyTitle: {
    fontFamily: Fonts.bold,
    fontSize: FontSizes.lg,
    color: Palette.white,
    textAlign: "center",
  },
  emptySubtitle: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.sm,
    color: Palette.base400,
    textAlign: "center",
    lineHeight: LineHeights.sm * 1.4,
  },
});
