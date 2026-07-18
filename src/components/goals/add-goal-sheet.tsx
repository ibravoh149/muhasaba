import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Ionicons } from '@expo/vector-icons';

import { ThemedButton } from '@/components/themed-button';
import { ThemedText } from '@/components/themed-text';
import { BorderRadius, BottomTabInset, Fonts, FontSizes, Palette, Spacing } from '@/constants/theme';
import type { DeedCategory } from '@/types/deed';

function CategoryRow({
  category,
  isActive,
  isSelected,
  onToggle,
}: Readonly<{
  category: DeedCategory;
  isActive: boolean;
  isSelected: boolean;
  onToggle: () => void;
}>) {
  const { t } = useTranslation();

  return (
    <Pressable
      style={[
        styles.categoryRow,
        isSelected && styles.categoryRowSelected,
        isActive && styles.categoryRowActive,
      ]}
      onPress={onToggle}
      disabled={isActive}
    >
      <ThemedText style={[styles.categoryName, isActive && styles.categoryNameMuted]}>
        {t(`goals.${category.key}`, { defaultValue: category.name })}
      </ThemedText>
      {isActive ? (
        <View style={styles.addedBadge}>
          <ThemedText style={styles.addedBadgeText}>{t('goals.alreadyAdded')}</ThemedText>
        </View>
      ) : (
        <View style={[styles.checkCircle, isSelected && styles.checkCircleSelected]}>
          {isSelected && <Ionicons name="checkmark" size={14} color={Palette.background} />}
        </View>
      )}
    </Pressable>
  );
}

export function AddGoalSheet({
  visible,
  onClose,
  allCategories,
  activeIds,
  selectedIds,
  onToggle,
  onConfirm,
  isPending,
}: Readonly<{
  visible: boolean;
  onClose: () => void;
  allCategories: DeedCategory[];
  activeIds: Set<string>;
  selectedIds: Set<string>;
  onToggle: (id: string) => void;
  onConfirm: () => void;
  isPending: boolean;
}>) {
  const { t } = useTranslation();

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} />
      <View style={styles.addSheet}>
        <View style={styles.sheetHeader}>
          <ThemedText style={styles.sheetTitle}>{t('goals.addGoal')}</ThemedText>
          <Pressable onPress={onClose} hitSlop={8}>
            <Ionicons name="close" size={20} color={Palette.white} />
          </Pressable>
        </View>

        <ThemedText style={styles.addSubtitle}>{t('goals.addGoalSubtitle')}</ThemedText>

        <ScrollView
          style={styles.addScroll}
          contentContainerStyle={styles.addScrollContent}
          showsVerticalScrollIndicator={false}
        >
          {allCategories.map((cat) => (
            <CategoryRow
              key={cat.id}
              category={cat}
              isActive={activeIds.has(cat.id)}
              isSelected={selectedIds.has(cat.id)}
              onToggle={() => onToggle(cat.id)}
            />
          ))}
        </ScrollView>

        <View style={styles.addFooter}>
          <ThemedButton
            label={t('goals.confirmAdd')}
            onPress={onConfirm}
            disabled={selectedIds.size === 0 || isPending}
            loading={isPending}
          />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  addSheet: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    maxHeight: '80%',
    backgroundColor: Palette.primaryShade1,
    borderTopLeftRadius: BorderRadius.xl,
    borderTopRightRadius: BorderRadius.xl,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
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
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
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
    alignItems: 'center',
    justifyContent: 'center',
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
