import { StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';

import { BottomSheet } from '@/components/bottom-sheet';
import { HintedScrollView } from '@/components/more-below';
import { SelectOption } from '@/components/select-option';
import { Spacing } from '@/constants/theme';
import { type ReciterId, RECITERS } from '@/lib/memorize-offline';

export const reciterNameKey = (reciter: ReciterId) =>
  `memorization.reciters.${RECITERS.find((item) => item.id === reciter)?.name ?? 'alafasy'}`;

/** Chooses whose recitation is played. */
export function ReciterSheet({
  visible,
  reciter,
  onChoose,
  onClose,
}: Readonly<{ visible: boolean; reciter: ReciterId; onChoose: (reciter: ReciterId) => void; onClose: () => void }>) {
  const { t } = useTranslation();
  return (
    <BottomSheet visible={visible} onClose={onClose} title={t('memorization.practice.reciter')} maxHeight="75%">
      <HintedScrollView surface="sheet" contentContainerStyle={styles.list} showsVerticalScrollIndicator={false}>
        {RECITERS.map((item) => (
          <SelectOption
            key={item.id}
            label={t(`memorization.reciters.${item.name}`)}
            selected={reciter === item.id}
            onPress={() => {
              onChoose(item.id);
              onClose();
            }}
          />
        ))}
      </HintedScrollView>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  list: { gap: Spacing.sm, paddingBottom: Spacing.lg },
});
