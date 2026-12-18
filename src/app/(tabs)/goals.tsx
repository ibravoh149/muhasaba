import { useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { useTranslation } from "react-i18next";
import { SafeAreaView } from "react-native-safe-area-context";

import { useRouter } from "expo-router";

import { Ionicons } from "@expo/vector-icons";

import { GoalCard } from "@/components/goal-card";
import { AddGoalSheet } from "@/components/goals/add-goal-sheet";
import { ManageGoalSheet } from "@/components/goals/manage-goal-sheet";
import { RemoveGoalDialog } from "@/components/goals/remove-goal-dialog";
import { ThemedButton } from "@/components/themed-button";
import { ThemedText } from "@/components/themed-text";
import {
  BottomTabInset,
  Fonts,
  FontSizes,
  Palette,
  Spacing,
} from "@/constants/theme";
import { useDeedCategories } from "@/hooks/use-deed-categories";
import {
  useAddDeedCategories,
  useRemoveDeedCategory,
  useUserDeedConfigs,
} from "@/hooks/use-deed-configs";
import { toHijri } from "@/lib/hijri";
import { alertChangeNotSaved } from "@/lib/log-error";
import type { UserDeedConfig } from "@/types/deed";

const hijri = toHijri(new Date());

export default function GoalsScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { data: configs = [], isLoading, isError, refetch } = useUserDeedConfigs();
  const { data: allCategories = [] } = useDeedCategories();

  const removeMutation = useRemoveDeedCategory();
  const addMutation = useAddDeedCategories();

  const [managing, setManaging] = useState<UserDeedConfig | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [addingGoal, setAddingGoal] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const activeIds = new Set(configs.map((c) => c.category_id.id));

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

  return (
    <SafeAreaView style={styles.root} edges={["top"]}>
      <View style={styles.header}>
        <ThemedText style={styles.headerTitle}>{t("goals.allGoalsTitle")}</ThemedText>
        <Pressable onPress={openAddGoal} hitSlop={8} style={styles.addBtn}>
          <Ionicons name="add" size={22} color={Palette.white} />
        </Pressable>
      </View>

      <View style={styles.dateRow}>
        <ThemedText style={styles.dateText}>
          {hijri.day}, {hijri.dayName} {hijri.monthName} {hijri.year}
        </ThemedText>
      </View>

      <View style={styles.sectionHead}>
        <ThemedText style={styles.sectionTitle}>{t("goals.ongoingGoals")}</ThemedText>
        <ThemedText style={styles.sectionSubtitle}>
          {t("goals.ongoingGoalsSubtitle")}
        </ThemedText>
      </View>

      {isLoading ? (
        <ActivityIndicator style={styles.loader} color={Palette.primary} />
      ) : (
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: BottomTabInset + Spacing.xl },
          ]}
          showsVerticalScrollIndicator={false}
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
          {configs.map((config) => (
            <GoalCard
              key={config.id}
              config={config}
              onPress={() => {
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
              }}
              onManage={() => openManage(config)}
            />
          ))}
        </ScrollView>
      )}

      <ManageGoalSheet
        visible={!!managing && !confirming}
        onClose={closeAll}
        onEdit={handleEdit}
        onRequestRemove={() => setConfirming(true)}
      />

      <RemoveGoalDialog
        visible={confirming}
        onClose={closeAll}
        onRemove={handleRemove}
        isPending={removeMutation.isPending}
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
  root: {
    flex: 1,
    backgroundColor: Palette.background,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
  },
  headerTitle: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.md,
    color: Palette.white,
    textAlign: "center",
    flex: 1,
  },
  addBtn: {
    position: "absolute",
    right: Spacing.lg,
  },
  dateRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.xs,
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.sm,
  },
  dateText: {
    fontFamily: Fonts.bold,
    fontSize: FontSizes.xl,
    color: Palette.white,
  },
  sectionHead: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.md,
    gap: 4,
  },
  sectionTitle: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.sm,
    color: Palette.white,
  },
  sectionSubtitle: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.xs,
    color: Palette.base400,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: Spacing.lg,
    gap: Spacing.sm,
  },
  loader: {
    marginTop: Spacing.xl,
  },
  notice: {
    alignItems: "center",
    gap: Spacing.md,
    paddingVertical: Spacing.xl,
  },
  noticeText: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.sm,
    color: Palette.base400,
    textAlign: "center",
  },
});
