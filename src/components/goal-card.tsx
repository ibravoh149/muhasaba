import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { useTranslation } from "react-i18next";

import { Image } from "expo-image";

import { Ionicons } from "@expo/vector-icons";

import { CATEGORY_IMAGES } from "@/components/goal-config/category-images";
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
import { useAuth } from "@/context/auth";
import { flipInRtl } from "@/lib/rtl";
import type { UserDeedConfig } from "@/types/deed";

const CARD_WIDTH = 272;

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
    <Pressable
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
    </Pressable>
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
  onViewAll,
}: Readonly<{
  configs: UserDeedConfig[];
  isLoading: boolean;
  horizontal?: boolean;
  onNavigate: (config: UserDeedConfig) => void;
  onViewAll?: () => void;
}>) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const MAX_VISIBLE_CARDS = 3;

  if (isLoading) {
    return <ActivityIndicator style={styles.loader} color={Palette.primary} />;
  }

  const allUnconfigured = configs.every((c) => !c.isConfigured);
  if (allUnconfigured) {
    const first = configs.find((c) => !c.isConfigured) ?? configs[0];
    return <EmptyState onSetGoals={() => first && onNavigate(first)} />;
  }

  const cardPress = (config: UserDeedConfig) => {
    onNavigate(config);
  };

  return (
    <View>
      {user?.has_activity && (
        <View style={styles.sectionHeader}>
          <ThemedText style={styles.sectionTitle}>
            {t("dashboard.ongoingGoals")}
          </ThemedText>
          {onViewAll && (
            <Pressable style={styles.viewAllRow} onPress={onViewAll}>
              <View style={styles.viewAllDot} />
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
      )}

      {horizontal ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.horizontalScroll}
          contentContainerStyle={styles.horizontalContent}
        >
          {configs.slice(0, MAX_VISIBLE_CARDS).map((config) => (
            <GoalCard
              key={config.id}
              config={config}
              onPress={() => cardPress(config)}
              width={CARD_WIDTH}
            />
          ))}
        </ScrollView>
      ) : (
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
  progressRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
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
  horizontalScroll: {
    marginHorizontal: -Spacing.lg,
  },
  horizontalContent: {
    paddingHorizontal: Spacing.lg,
    gap: Spacing.sm,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: Spacing.sm,
  },
  sectionTitle: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.xs,
    color: Palette.white,
    flex: 1,
  },
  viewAllRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  viewAllDot: {
    width: 7,
    height: 7,
    borderRadius: BorderRadius.full,
    backgroundColor: Palette.accent,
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
  loader: {
    marginTop: Spacing.xl,
  },
});
