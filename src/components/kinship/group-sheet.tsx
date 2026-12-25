import { FlatList, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';

import { BottomSheet } from '@/components/bottom-sheet';
import { SelectOption } from '@/components/select-option';
import { Spacing } from '@/constants/theme';
import type { KinGroup } from '@/hooks/use-kinship';

export function KinGroupSheet({
  visible,
  groups,
  selectedId,
  onPick,
  onClose,
}: Readonly<{
  visible: boolean;
  groups: KinGroup[];
  selectedId: string | null;
  onPick: (groupId: string | null) => void;
  onClose: () => void;
}>) {
  const { t } = useTranslation();
  const rows: { id: string | null; name: string }[] = [{ id: null, name: t('kinship.noGroup') }, ...groups];

  return (
    <BottomSheet visible={visible} onClose={onClose} title={t('kinship.group')} maxHeight="75%">
      <FlatList
        data={rows}
        keyExtractor={(row) => row.id ?? 'none'}
        contentContainerStyle={styles.list}
        renderItem={({ item }) => (
          <SelectOption
            label={item.name}
            selected={item.id === selectedId}
            onPress={() => {
              onPick(item.id);
              onClose();
            }}
          />
        )}
      />
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  list: { gap: 2, paddingHorizontal: Spacing.md, paddingBottom: Spacing.lg },
});
