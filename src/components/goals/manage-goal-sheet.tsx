import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Ionicons } from '@expo/vector-icons';

import { ThemedText } from '@/components/themed-text';
import { BorderRadius, BottomTabInset, Fonts, FontSizes, Palette, Spacing } from '@/constants/theme';

const ERROR_COLOR = '#E05252';

export function ManageGoalSheet({
  visible,
  onClose,
  onEdit,
  onRequestRemove,
}: Readonly<{
  visible: boolean;
  onClose: () => void;
  onEdit: () => void;
  onRequestRemove: () => void;
}>) {
  const { t } = useTranslation();

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} />
      <View style={styles.sheet}>
        <View style={styles.sheetHeader}>
          <ThemedText style={styles.sheetTitle}>{t('goals.manageGoal')}</ThemedText>
          <Pressable onPress={onClose} hitSlop={8}>
            <Ionicons name="close" size={20} color={Palette.white} />
          </Pressable>
        </View>

        <Pressable style={styles.sheetOption} onPress={onEdit}>
          <ThemedText style={styles.sheetOptionText}>{t('goals.editGoal')}</ThemedText>
        </Pressable>

        <View style={styles.sheetDivider} />

        <Pressable style={styles.sheetOption} onPress={onRequestRemove}>
          <ThemedText style={[styles.sheetOptionText, styles.sheetOptionDanger]}>
            {t('goals.removeGoal')}
          </ThemedText>
        </Pressable>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  sheet: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: Palette.primaryShade1,
    borderTopLeftRadius: BorderRadius.xl,
    borderTopRightRadius: BorderRadius.xl,
    paddingBottom: BottomTabInset + Spacing.md,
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
});
