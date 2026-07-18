import { useState } from "react";
import {
  ActivityIndicator,
  Modal,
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
import { useDeedCategories } from "@/hooks/use-deed-categories";
import {
  useAddDeedCategories,
  useRemoveDeedCategory,
  useUserDeedConfigs,
} from "@/hooks/use-deed-configs";
import { toHijri } from "@/lib/hijri";
import type { UserDeedConfig } from "@/types/deed";

const ERROR_COLOR = "#E05252";

const hijri = toHijri(new Date());

export default function GoalsScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { data: configs = [], isLoading } = useUserDeedConfigs();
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
    await removeMutation.mutateAsync(managing.category_id.id);
    closeAll();
  }

  async function handleAddGoals() {
    if (selectedIds.size === 0) return;
    await addMutation.mutateAsync([...selectedIds]);
    setAddingGoal(false);
    setSelectedIds(new Set());
  }

  return (
    <SafeAreaView style={styles.root} edges={["top"]}>
      <View style={styles.header}>
        <ThemedText style={styles.headerTitle}>{t("goals.allGoalsTitle")}</ThemedText>
        <Pressable onPress={openAddGoal} hitSlop={8} style={styles.addBtn}>
          <Ionicons name="add" size={22} color={Palette.white} />
        </Pressable>
      </View>

      <Pressable style={styles.dateRow}>
        <ThemedText style={styles.dateText}>
          {hijri.day}, {hijri.dayName} {hijri.monthName} {hijri.year}
        </ThemedText>
        <Ionicons name="chevron-down" size={14} color={Palette.base400} />
      </Pressable>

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
          {configs.map((config) => (
            <GoalCard
              key={config.id}
              config={config}
              onPress={() => {
                if (!config.isConfigured) {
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

      <Modal
        visible={!!managing && !confirming}
        transparent
        animationType="slide"
        onRequestClose={closeAll}
      >
        <Pressable style={styles.backdrop} onPress={closeAll} />
        <View style={styles.sheet}>
          <View style={styles.sheetHeader}>
            <ThemedText style={styles.sheetTitle}>{t("goals.manageGoal")}</ThemedText>
            <Pressable onPress={closeAll} hitSlop={8}>
              <Ionicons name="close" size={20} color={Palette.white} />
            </Pressable>
          </View>

          <Pressable style={styles.sheetOption} onPress={handleEdit}>
            <ThemedText style={styles.sheetOptionText}>{t("goals.editGoal")}</ThemedText>
          </Pressable>

          <View style={styles.sheetDivider} />

          <Pressable style={styles.sheetOption} onPress={() => setConfirming(true)}>
            <ThemedText style={[styles.sheetOptionText, styles.sheetOptionDanger]}>
              {t("goals.removeGoal")}
            </ThemedText>
          </Pressable>
        </View>
      </Modal>

      <Modal
        visible={confirming}
        transparent
        animationType="fade"
        onRequestClose={closeAll}
      >
        <Pressable style={styles.backdrop} onPress={closeAll} />
        <View style={styles.dialog}>
          <Pressable style={styles.dialogClose} onPress={closeAll} hitSlop={8}>
            <Ionicons name="close" size={20} color={Palette.white} />
          </Pressable>
          <ThemedText style={styles.dialogTitle}>{t("goals.removeGoalTitle")}</ThemedText>
          <ThemedText style={styles.dialogMessage}>
            {t("goals.removeGoalMessage")}
          </ThemedText>
          <Pressable style={styles.keepBtn} onPress={closeAll}>
            <ThemedText style={styles.keepBtnText}>{t("goals.keepGoal")}</ThemedText>
          </Pressable>
          <Pressable
            style={styles.removeBtn}
            onPress={handleRemove}
            disabled={removeMutation.isPending}
          >
            {removeMutation.isPending ? (
              <ActivityIndicator size="small" color={ERROR_COLOR} />
            ) : (
              <ThemedText style={styles.removeBtnText}>{t("goals.removeGoal")}</ThemedText>
            )}
          </Pressable>
        </View>
      </Modal>

      <Modal
        visible={addingGoal}
        transparent
        animationType="slide"
        onRequestClose={() => setAddingGoal(false)}
      >
        <Pressable style={styles.backdrop} onPress={() => setAddingGoal(false)} />
        <View style={styles.addSheet}>
          <View style={styles.sheetHeader}>
            <ThemedText style={styles.sheetTitle}>{t("goals.addGoal")}</ThemedText>
            <Pressable onPress={() => setAddingGoal(false)} hitSlop={8}>
              <Ionicons name="close" size={20} color={Palette.white} />
            </Pressable>
          </View>

          <ThemedText style={styles.addSubtitle}>{t("goals.addGoalSubtitle")}</ThemedText>

          <ScrollView
            style={styles.addScroll}
            contentContainerStyle={styles.addScrollContent}
            showsVerticalScrollIndicator={false}
          >
            {allCategories.map((cat) => {
              const isActive = activeIds.has(cat.id);
              const isSelected = selectedIds.has(cat.id);
              return (
                <Pressable
                  key={cat.id}
                  style={[
                    styles.categoryRow,
                    isSelected && styles.categoryRowSelected,
                    isActive && styles.categoryRowActive,
                  ]}
                  onPress={() => !isActive && toggleCategory(cat.id)}
                  disabled={isActive}
                >
                  <ThemedText
                    style={[
                      styles.categoryName,
                      isActive && styles.categoryNameMuted,
                    ]}
                  >
                    {t(`goals.${cat.key}`, { defaultValue: cat.name })}
                  </ThemedText>
                  {isActive ? (
                    <View style={styles.addedBadge}>
                      <ThemedText style={styles.addedBadgeText}>
                        {t("goals.alreadyAdded")}
                      </ThemedText>
                    </View>
                  ) : (
                    <View style={[styles.checkCircle, isSelected && styles.checkCircleSelected]}>
                      {isSelected && (
                        <Ionicons name="checkmark" size={14} color={Palette.background} />
                      )}
                    </View>
                  )}
                </Pressable>
              );
            })}
          </ScrollView>

          <View style={styles.addFooter}>
            <ThemedButton
              label={t("goals.confirmAdd")}
              onPress={handleAddGoals}
              disabled={selectedIds.size === 0 || addMutation.isPending}
              loading={addMutation.isPending}
            />
          </View>
        </View>
      </Modal>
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
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: "rgba(0,0,0,0.5)",
  },
  sheet: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: Palette.primaryShade1,
    borderTopLeftRadius: BorderRadius.xl,
    borderTopRightRadius: BorderRadius.xl,
    paddingBottom: BottomTabInset + Spacing.md,
  },
  sheetHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Palette.secondaryTint,
  },
  sheetTitle: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.md,
    color: Palette.white,
  },
  sheetOption: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  sheetDivider: {
    height: 1,
    backgroundColor: Palette.secondaryTint,
    marginHorizontal: Spacing.lg,
  },
  sheetOptionText: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.md,
    color: Palette.white,
  },
  sheetOptionDanger: {
    color: ERROR_COLOR,
  },
  dialog: {
    position: "absolute",
    bottom: BottomTabInset + Spacing.lg,
    left: Spacing.lg,
    right: Spacing.lg,
    backgroundColor: Palette.primaryShade1,
    borderRadius: BorderRadius.xl,
    padding: Spacing.lg,
    gap: Spacing.md,
    alignItems: "center",
  },
  dialogClose: {
    position: "absolute",
    top: Spacing.md,
    right: Spacing.md,
  },
  dialogTitle: {
    fontFamily: Fonts.bold,
    fontSize: FontSizes.lg,
    color: Palette.white,
    textAlign: "center",
    marginTop: Spacing.sm,
  },
  dialogMessage: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.sm,
    color: Palette.base400,
    textAlign: "center",
  },
  keepBtn: {
    width: "100%",
    backgroundColor: Palette.primary,
    borderRadius: BorderRadius.full,
    paddingVertical: Spacing.md,
    alignItems: "center",
  },
  keepBtnText: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.md,
    color: Palette.white,
  },
  removeBtn: {
    width: "100%",
    backgroundColor: Palette.secondaryTint,
    borderRadius: BorderRadius.full,
    paddingVertical: Spacing.md,
    alignItems: "center",
  },
  removeBtnText: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.md,
    color: ERROR_COLOR,
  },
  addSheet: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    maxHeight: "80%",
    backgroundColor: Palette.primaryShade1,
    borderTopLeftRadius: BorderRadius.xl,
    borderTopRightRadius: BorderRadius.xl,
  },
  addSubtitle: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.sm,
    color: Palette.base400,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.xs,
  },
  addScroll: {
    flex: 1,
  },
  addScrollContent: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    gap: Spacing.sm,
  },
  categoryRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.md,
    borderWidth: 1,
    borderColor: Palette.base700,
    borderRadius: BorderRadius.lg,
  },
  categoryRowSelected: {
    borderColor: Palette.primary,
    backgroundColor: Palette.secondaryTint,
  },
  categoryRowActive: {
    opacity: 0.45,
  },
  categoryName: {
    fontFamily: Fonts.medium,
    fontSize: FontSizes.sm,
    color: Palette.white,
    flex: 1,
  },
  categoryNameMuted: {
    color: Palette.base400,
  },
  addedBadge: {
    backgroundColor: Palette.secondaryTint,
    borderRadius: BorderRadius.full,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
  },
  addedBadgeText: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.xs,
    color: Palette.base400,
  },
  checkCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: Palette.base500,
    alignItems: "center",
    justifyContent: "center",
  },
  checkCircleSelected: {
    borderColor: Palette.primary,
    backgroundColor: Palette.primary,
  },
  addFooter: {
    padding: Spacing.lg,
    paddingBottom: BottomTabInset + Spacing.md,
    borderTopWidth: 1,
    borderTopColor: Palette.secondaryTint,
  },
});
