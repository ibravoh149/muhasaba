import { useState } from "react";
import { Platform, ScrollView, StyleSheet, View } from "react-native";
import { useTranslation } from "react-i18next";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";

import { useRouter } from "expo-router";

import {
  ActivityHeatmap,
  ActivityInfoModal,
} from "@/components/activity-heatmap";
import { DailySummarySheet } from "@/components/daily-summary-sheet";
import {
  DashboardHeader,
  NextPrayerCard,
  QuickLinks,
} from "@/components/dashboard-components";
import { GoalsList } from "@/components/goal-card";
import { Appear } from "@/components/motion";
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
import { useToday } from "@/hooks/use-today";
import type { UserDeedConfig } from "@/types/deed";

export default function HomeScreen() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const insets = useSafeAreaInsets();
  const scrollPaddingBottom =
    Platform.OS === "android"
      ? 56 + insets.bottom + Spacing.xl
      : 49 + insets.bottom + Spacing.xl;
  const router = useRouter();
  const [heatmapInfoVisible, setHeatmapInfoVisible] = useState(false);
  const [summaryDate, setSummaryDate] = useState<string | null>(null);
  const { data: configs = [], isLoading } = useUserDeedConfigs();
  const today = useToday();
  const now = new Date();
  const [activityYear, setActivityYear] = useState(now.getFullYear());
  const [activityMonth, setActivityMonth] = useState(now.getMonth());
  const [shownDay, setShownDay] = useState(today);
  if (shownDay !== today) {
    // A calendar left on the month that was current follows the day into the new month.
    const [year, month] = shownDay.split("-").map(Number);
    if (activityYear === year && activityMonth === month - 1) {
      setActivityYear(now.getFullYear());
      setActivityMonth(now.getMonth());
    }
    setShownDay(today);
  }
  const { data: activityData, isLoading: activityLoading } = useMonthlyActivity(
    activityYear,
    activityMonth,
  );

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
        <Appear>
          <NextPrayerCard />
        </Appear>
        <Appear index={1}>
          <QuickLinks />
        </Appear>

        <Appear index={2}>
          <GoalsList
            configs={configs}
            isLoading={isLoading}
            onNavigate={navigateToConfig}
            onLog={(config) =>
              router.push(
                `/(questionnaire)/${config.id}?categoryKey=${config.category_id.key}`,
              )
            }
            onViewAll={() => router.push("/(tabs)/goals")}
          />
        </Appear>

        {hasActivity && (
          <Appear index={3}>
            <ActivityHeatmap
              data={activityData}
              month={activityMonth}
              year={activityYear}
              onMonthChange={(y, m) => {
                setActivityYear(y);
                setActivityMonth(m);
              }}
              onCellPress={setSummaryDate}
              isLoading={activityLoading}
              label={
                activityYear === now.getFullYear() && activityMonth === now.getMonth()
                  ? t("dashboard.thisMonth")
                  : t("dashboard.activityTitle")
              }
              showLegend={Platform.OS === "android"}
            />
          </Appear>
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
    gap: Spacing.md,
  },
  greeting: {
    gap: Spacing.xs,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm,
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
