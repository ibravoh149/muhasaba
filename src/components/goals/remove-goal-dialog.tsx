import { ActivityIndicator, Modal, Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Ionicons } from '@expo/vector-icons';

import { ThemedText } from '@/components/themed-text';
import { BorderRadius, BottomTabInset, Fonts, FontSizes, Palette, Spacing } from '@/constants/theme';
import { isolated } from '@/lib/rtl';

const ERROR_COLOR = '#E05252';

export function RemoveGoalDialog({
  visible,
  onClose,
  onRemove,
  isPending,
  challengeTitles = [],
}: Readonly<{
  visible: boolean;
  onClose: () => void;
  onRemove: () => void;
  isPending: boolean;
  challengeTitles?: string[];
}>) {
  const { t } = useTranslation();
  const challengeNote =
    challengeTitles.length === 1
      ? t('goals.removeGoalChallenge', { title: isolated(challengeTitles[0]) })
      : t('goals.removeGoalChallenges', { count: challengeTitles.length });

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} />
      <View style={styles.dialog}>
        <Pressable style={styles.dialogClose} onPress={onClose} hitSlop={8}>
          <Ionicons name="close" size={20} color={Palette.white} />
        </Pressable>
        <ThemedText style={styles.dialogTitle}>{t('goals.removeGoalTitle')}</ThemedText>
        <ThemedText style={styles.dialogMessage}>{t('goals.removeGoalMessage')}</ThemedText>
        {challengeTitles.length > 0 && (
          <View style={styles.challengeNote}>
            <Ionicons name="trophy-outline" size={18} color={Palette.white} />
            <ThemedText style={styles.challengeNoteText}>{challengeNote}</ThemedText>
          </View>
        )}
        <Pressable style={styles.keepBtn} onPress={onClose}>
          <ThemedText style={styles.keepBtnText}>{t('goals.keepGoal')}</ThemedText>
        </Pressable>
        <Pressable style={styles.removeBtn} onPress={onRemove} disabled={isPending}>
          {isPending ? (
            <ActivityIndicator size="small" color={ERROR_COLOR} />
          ) : (
            <ThemedText style={styles.removeBtnText}>{t('goals.removeGoal')}</ThemedText>
          )}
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
  dialog: {
    position: 'absolute',
    bottom: BottomTabInset + Spacing.lg,
    left: Spacing.lg,
    right: Spacing.lg,
    backgroundColor: Palette.primaryShade1,
    borderRadius: BorderRadius.xl,
    padding: Spacing.lg,
    gap: Spacing.md,
    alignItems: 'center',
  },
  dialogClose: {
    position: 'absolute',
    top: Spacing.md,
    right: Spacing.md,
  },
  dialogTitle: {
    fontFamily: Fonts.bold,
    fontSize: FontSizes.lg,
    color: Palette.white,
    textAlign: 'center',
    marginTop: Spacing.sm,
  },
  dialogMessage: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.sm,
    color: Palette.base400,
    textAlign: 'center',
  },
  challengeNote: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
    width: '100%',
    padding: Spacing.md,
    borderRadius: BorderRadius.md,
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  challengeNoteText: {
    flex: 1,
    fontFamily: Fonts.regular,
    fontSize: FontSizes.sm,
    color: Palette.white,
  },
  keepBtn: {
    width: '100%',
    backgroundColor: Palette.primary,
    borderRadius: BorderRadius.full,
    paddingVertical: Spacing.md,
    alignItems: 'center',
  },
  keepBtnText: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.md,
    color: Palette.white,
  },
  removeBtn: {
    width: '100%',
    backgroundColor: Palette.secondaryTint,
    borderRadius: BorderRadius.full,
    paddingVertical: Spacing.md,
    alignItems: 'center',
  },
  removeBtnText: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.md,
    color: ERROR_COLOR,
  },
});
