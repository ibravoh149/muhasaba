import { StyleSheet, View } from "react-native";
import { useTranslation } from "react-i18next";

import { Skeleton } from "@/components/motion";
import { ThemedButton } from "@/components/themed-button";
import { ThemedText } from "@/components/themed-text";
import { TodayCard } from "@/components/today-card";
import {
  BorderRadius,
  Fonts,
  FontSizes,
  LineHeights,
  Palette,
  Spacing,
} from "@/constants/theme";
import type { UserDeedConfig } from "@/types/deed";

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
  onNavigate,
  onLog,
  onViewAll,
}: Readonly<{
  configs: UserDeedConfig[];
  isLoading: boolean;
  onNavigate: (config: UserDeedConfig) => void;
  onLog: (config: UserDeedConfig) => void;
  onViewAll?: () => void;
}>) {
  if (isLoading) {
    return (
      <View style={styles.goalsList}>
        <Skeleton height={20} width={96} />
        <Skeleton height={132} radius={BorderRadius.lg} />
      </View>
    );
  }

  const first = configs.find((c) => !c.isConfigured) ?? configs[0];
  if (configs.every((c) => !c.isConfigured)) {
    // With no goal at all there is nothing to set up yet: the goals list is where one is added.
    return <EmptyState onSetGoals={() => (first ? onNavigate(first) : onViewAll?.())} />;
  }

  return <TodayCard configs={configs} onLog={onLog} onViewAll={onViewAll} />;
}

const styles = StyleSheet.create({
  goalsList: {
    gap: Spacing.sm,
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
