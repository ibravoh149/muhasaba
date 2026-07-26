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
import { BottomSheet } from "@/components/bottom-sheet";
import { DailySummarySheet } from "@/components/daily-summary-sheet";
import { CATEGORY_IMAGES } from "@/components/goal-config/category-images";
import { ProgressBar } from "@/components/progress-bar";
import { ThemedButton } from "@/components/themed-button";
import { ThemedText } from "@/components/themed-text";
import {
  BorderRadius,
  Fonts,
  FontSizes,
  Palette,
  Spacing,
} from "@/constants/theme";
import { useCategoryMonthlyActivity } from "@/hooks/use-activity";
import { useUserDeedConfigs } from "@/hooks/use-deed-configs";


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

// Module-level ref — lets GoalMenuButton be passed directly to headerRight (no inline arrow)
// without needing props. Safe because only one GoalDetailScreen is ever mounted at a time.
const goalMenuCallback = { current: undefined as (() => void) | undefined };

function GoalMenuButton() {
  return (
    <Pressable onPress={() => goalMenuCallback.current?.()} hitSlop={8}>
      <Ionicons name="ellipsis-vertical" size={20} color={Palette.white} />
    </Pressable>
  );
}

export default function GoalDetailScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { categoryId } = useLocalSearchParams<{ categoryId: string }>();

  const { data: configs } = useUserDeedConfigs();
  const config = configs?.find((c) => c.id === categoryId);

  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth());
  const { data: activityData, isLoading: activityLoading } = useCategoryMonthlyActivity(config?.category_id.id, year, month);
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

  const switcherItems = (configs ?? []).map((c) => ({
    id: c.id,
    key: c.category_id.key,
    name: t(`goals.${c.category_id.key}`),
  }));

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
        options={{ title: t(`goals.${categoryKey}`), headerRight: GoalMenuButton }}
      />

      <ScrollView
        style={styles.flex}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* Goal card */}
        <View style={styles.goalCard}>
          <View style={styles.goalCardLeft}>
            {goalImage ? (
              <Image source={goalImage} style={styles.goalImage} />
            ) : (
              <View style={[styles.goalImage, styles.goalImageFallback]} />
            )}
            <View style={styles.goalInfo}>
              <ThemedText style={styles.goalName} numberOfLines={2}>
                {t(`goals.${categoryKey}`)}
              </ThemedText>
              <ThemedText style={styles.goalPct}>
                {t("dashboard.progressThisMonth", { pct: progress })}
              </ThemedText>
              <ProgressBar progress={progress} height={3} />
            </View>
          </View>
          <Pressable
            style={styles.switcherButton}
            onPress={() => setSwitcherVisible(true)}
            hitSlop={8}
          >
            <Ionicons name="chevron-down" size={20} color={Palette.white} />
          </Pressable>
        </View>

        {/* Heatmap section */}
        <View style={styles.heatmapMeta}>
          <ThemedText style={styles.heatmapMetaText}>
            {t("goalDetail.consistency")}
          </ThemedText>
          <ThemedText style={styles.heatmapMetaText}>
            {t("goalDetail.tapToView")}
          </ThemedText>
          <Pressable hitSlop={8} style={styles.filterIcon}>
            <Ionicons
              name="options-outline"
              size={18}
              color={Palette.base400}
            />
          </Pressable>
        </View>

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

      </ScrollView>

      {/* Sticky footer */}
      <View style={styles.footer}>
        <ThemedButton
          label={t("goalDetail.updateGoal")}
          onPress={() =>
            router.push(
              `/(questionnaire)/${categoryId}?categoryKey=${categoryKey}`,
            )
          }
          fullWidth
        />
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

  goalCard: {
    backgroundColor: Palette.primaryShade1,
    borderRadius: BorderRadius.lg,
    padding: Spacing.sm,
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
  },
  goalCardLeft: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
  },
  goalImage: {
    width: 72,
    height: 72,
    borderRadius: BorderRadius.md,
  },
  goalImageFallback: {
    backgroundColor: Palette.base700,
  },
  goalInfo: {
    flex: 1,
    gap: 6,
  },
  goalName: {
    fontFamily: Fonts.bold,
    fontSize: FontSizes.sm,
    color: Palette.white,
  },
  goalPct: {
    fontFamily: Fonts.medium,
    fontSize: FontSizes.xs,
    color: Palette.base400,
  },
  switcherButton: {
    padding: Spacing.xs,
  },

  heatmapMeta: {
    position: "relative",
    paddingRight: 30,
    gap: 2,
  },
  heatmapMetaText: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.sm,
    color: Palette.base400,
  },
  filterIcon: {
    position: "absolute",
    right: 0,
    top: 0,
  },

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
