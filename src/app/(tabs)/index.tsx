import { useState } from "react";
import { Platform, ScrollView, StyleSheet, View } from "react-native";
import { useTranslation } from "react-i18next";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

import { useRouter } from "expo-router";

import {
  ActivityHeatmap,
  ActivityInfoModal,
} from "@/components/activity-heatmap";
import { DailySummarySheet } from "@/components/daily-summary-sheet";
import {
  DashboardHeader,
  NextPrayerCard,
  ReadQuranCard,
} from "@/components/dashboard-components";
import { GoalsList } from "@/components/goal-card";
import { ThemedText } from "@/components/themed-text";
import {
  Fonts,
  FontSizes,
  LineHeights,
  Palette,
  Spacing,
} from "@/constants/theme";
import { useAuth } from "@/context/auth";
import { useMonthlyActivity } from "@/hooks/use-activity";
import { useUserDeedConfigs } from "@/hooks/use-deed-configs";
import type { UserDeedConfig } from "@/types/deed";

export default function HomeScreen() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const insets = useSafeAreaInsets();
  const scrollPaddingBottom = Platform.OS === "android"
    ? 56 + insets.bottom + Spacing.xl
    : 49 + insets.bottom + Spacing.xl;
  const router = useRouter();
  const [heatmapInfoVisible, setHeatmapInfoVisible] = useState(false);
  const [summaryDate, setSummaryDate] = useState<string | null>(null);
  const { data: configs = [], isLoading } = useUserDeedConfigs();
  const now = new Date();
  const [activityYear, setActivityYear] = useState(now.getFullYear());
  const [activityMonth, setActivityMonth] = useState(now.getMonth());
  const { data: activityData, isLoading: activityLoading } = useMonthlyActivity(activityYear, activityMonth);

  const allUnconfigured = configs.every((c) => !c.isConfigured);
  const hasActivity = user?.has_activity;

  function navigateToConfig(config: UserDeedConfig) {
    if (config.isConfigured) {
      router.push(`/(screens)/goal/${config.id}`);
    } else {
      router.push({
        pathname: "/(goal-config)/[categoryId]",
        params: {
          categoryId: config.id,
          categoryKey: config.category_id.key,
          categoryName: config.category_id.name,
        },
      });
    }
  }

  return (
    <SafeAreaView style={styles.root} edges={["top"]}>
      <DashboardHeader onInfoPress={() => setHeatmapInfoVisible(true)} />

      {!hasActivity && (
        <View style={styles.greeting}>
          <ThemedText style={styles.greetingText}>
            {t("dashboard.greeting", { name: user?.firstName ?? "" })} 👋
          </ThemedText>
          <ThemedText style={styles.greetingSubtitle}>
            {allUnconfigured
              ? t("dashboard.journeySubtitle")
              : t("dashboard.firstStep")}
          </ThemedText>
        </View>
      )}

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: scrollPaddingBottom },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <NextPrayerCard />
        <ReadQuranCard />

        <GoalsList
          configs={configs}
          isLoading={isLoading}
          horizontal={!!hasActivity}
          onNavigate={navigateToConfig}
          onViewAll={() => router.push("/(tabs)/goals")}
        />

        {hasActivity && (
          <ActivityHeatmap
            data={activityData}
            month={activityMonth}
            year={activityYear}
            onMonthChange={(y, m) => { setActivityYear(y); setActivityMonth(m); }}
            onCellPress={setSummaryDate}
            isLoading={activityLoading}
            title={t("dashboard.activityTitle")}
            subtitle={t("dashboard.activitySubtitle")}
            onSeeAllPress={() => router.push("/(screens)/stats")}
            showLegend={Platform.OS === "android"}
          />
        )}
      </ScrollView>

      <ActivityInfoModal
        visible={heatmapInfoVisible}
        onClose={() => setHeatmapInfoVisible(false)}
      />
      <DailySummarySheet
        visible={!!summaryDate}
        date={summaryDate}
        onClose={() => setSummaryDate(null)}
        onGoalPress={(categoryId) => {
          const config = configs.find((c) => c.category_id.id === categoryId);
          if (!config) return;
          setSummaryDate(null);
          router.push(`/(screens)/goal/${config.id}`);
        }}
      />
    </SafeAreaView>
  );
}

export const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Palette.background,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm,
    gap: Spacing.sm,
  },
  greeting: {
    gap: Spacing.xs,
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.sm,
  },
  greetingText: {
    fontFamily: Fonts.bold,
    fontSize: FontSizes.xl,
    color: Palette.white,
  },
  greetingSubtitle: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.sm,
    color: Palette.base400,
    lineHeight: LineHeights.sm * 1.4,
  },
});
