import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Ionicons } from '@expo/vector-icons';

import { ThemedText } from '@/components/themed-text';
import { BorderRadius, Fonts, FontSizes, Palette, Spacing } from '@/constants/theme';
import type { KinGroup } from '@/hooks/use-kinship';
import type { KinGroupFilter } from '@/lib/kinship';

export function KinFilter({
  query,
  onQuery,
  group,
  onGroup,
  groups,
  showNone,
}: Readonly<{
  query: string;
  onQuery: (query: string) => void;
  group: KinGroupFilter;
  onGroup: (group: KinGroupFilter) => void;
  /** The groups worth a chip: the ones with people in them. */
  groups: KinGroup[];
  showNone: boolean;
}>) {
  const { t } = useTranslation();
  const placeholder = t(groups.length > 0 ? 'kinship.searchPeople' : 'kinship.search');
  const chips: { key: KinGroupFilter; label: string }[] = [
    { key: 'all', label: t('kinship.all') },
    ...groups.map((g) => ({ key: g.id, label: g.name })),
    ...(showNone ? [{ key: 'none', label: t('kinship.noGroup') }] : []),
  ];

  return (
    <View style={styles.root}>
      <View style={styles.searchBar}>
        <Ionicons name="search-outline" size={18} color={Palette.base500} />
        <TextInput
          style={styles.searchInput}
          value={query}
          onChangeText={onQuery}
          placeholder={placeholder}
          placeholderTextColor={Palette.base500}
          accessibilityLabel={placeholder}
          autoCorrect={false}
          returnKeyType="search"
        />
        {query ? (
          <Pressable onPress={() => onQuery('')} hitSlop={10} accessibilityRole="button" accessibilityLabel={t('kinship.clearSearch')}>
            <Ionicons name="close-circle" size={18} color={Palette.base500} />
          </Pressable>
        ) : null}
      </View>
      {groups.length > 0 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.chips}
        >
          {chips.map((chip) => {
            const on = chip.key === group;
            return (
              <Pressable
                key={chip.key}
                style={[styles.chip, on && styles.chipOn]}
                onPress={() => onGroup(chip.key)}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
              >
                <ThemedText style={[styles.chipText, on && styles.chipTextOn]} numberOfLines={1}>
                  {chip.label}
                </ThemedText>
              </Pressable>
            );
          })}
        </ScrollView>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: Spacing.sm },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Palette.primaryShade1,
    borderRadius: BorderRadius.lg,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm + 2,
  },
  searchInput: { flex: 1, fontFamily: Fonts.regular, fontSize: FontSizes.sm, color: Palette.white, padding: 0 },
  chips: { gap: Spacing.xs },
  chip: {
    maxWidth: 180,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs + 2,
    borderRadius: BorderRadius.full,
    backgroundColor: Palette.primaryShade1,
  },
  chipOn: { backgroundColor: Palette.primary },
  chipText: { fontFamily: Fonts.regular, fontSize: FontSizes.xs, color: Palette.base400 },
  chipTextOn: { fontFamily: Fonts.semiBold, color: Palette.white },
});
