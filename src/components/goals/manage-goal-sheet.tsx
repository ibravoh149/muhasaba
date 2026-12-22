import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { BottomSheet } from '@/components/bottom-sheet';
import { ThemedText } from '@/components/themed-text';
import { Fonts, FontSizes, Palette, Spacing } from '@/constants/theme';

const ERROR_COLOR = '#E05252';

export function ManageGoalSheet({
  visible,
  onClose,
  onEdit,
  onRequestRemove,
  paused,
  onTogglePause,
  isPausePending,
}: Readonly<{
  visible: boolean;
  onClose: () => void;
  onEdit: () => void;
  onRequestRemove: () => void;
  paused?: boolean;
  onTogglePause?: () => void;
  isPausePending?: boolean;
}>) {
  const { t } = useTranslation();

  return (
    <BottomSheet visible={visible} onClose={onClose} title={t('goals.manageGoal')}>
      <Pressable style={styles.sheetOption} onPress={onEdit}>
        <ThemedText style={styles.sheetOptionText}>{t('goals.editGoal')}</ThemedText>
      </Pressable>

      <View style={styles.sheetDivider} />

      {onTogglePause ? (
        <>
          <Pressable
            style={[styles.sheetOption, isPausePending && styles.sheetOptionBusy]}
            onPress={onTogglePause}
            disabled={isPausePending}
          >
            <ThemedText style={styles.sheetOptionText}>
              {t(paused ? 'goals.resumeGoal' : 'goals.pauseGoal')}
            </ThemedText>
            <ThemedText style={styles.sheetOptionHint}>
              {t(paused ? 'goals.resumeGoalHint' : 'goals.pauseGoalHint')}
            </ThemedText>
          </Pressable>

          <View style={styles.sheetDivider} />
        </>
      ) : null}

      <Pressable style={styles.sheetOption} onPress={onRequestRemove}>
        <ThemedText style={[styles.sheetOptionText, styles.sheetOptionDanger]}>
          {t('goals.removeGoal')}
        </ThemedText>
      </Pressable>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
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
  sheetOptionHint: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.sm,
    color: Palette.base500,
    marginTop: 2,
  },
  sheetOptionBusy: {
    opacity: 0.5,
  },
  sheetOptionDanger: {
    color: ERROR_COLOR,
  },
});
