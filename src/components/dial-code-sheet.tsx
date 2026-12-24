import { useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { BottomSheet } from '@/components/bottom-sheet';
import { SelectOption } from '@/components/select-option';
import { ThemedInput } from '@/components/themed-input';
import { ThemedText } from '@/components/themed-text';
import { Fonts, FontSizes, Palette, Spacing } from '@/constants/theme';
import { countryName, type DialCountry, flagOf, searchCountries } from '@/lib/dial';

export function DialCodeSheet({
  visible,
  selectedIso,
  firstIso,
  onPick,
  onClose,
}: Readonly<{
  visible: boolean;
  selectedIso: string | undefined;
  /** The user's own country, listed first until they search. */
  firstIso?: string | null;
  onPick: (country: DialCountry) => void;
  onClose: () => void;
}>) {
  const { t, i18n } = useTranslation();
  const [query, setQuery] = useState('');
  const found = searchCountries(query, i18n.language);
  const own = query.trim() ? undefined : found.find((c) => c[0] === firstIso);
  const countries = own ? [own, ...found.filter((c) => c !== own)] : found;

  function close() {
    setQuery('');
    onClose();
  }

  return (
    <BottomSheet visible={visible} onClose={close} title={t('kinship.countryCode')} maxHeight="85%">
      <View style={styles.content}>
        <ThemedInput
          placeholder={t('kinship.countrySearch')}
          accessibilityLabel={t('kinship.countrySearch')}
          value={query}
          onChangeText={setQuery}
          autoCorrect={false}
        />
        <FlatList
          data={countries}
          keyExtractor={(country) => country[0]}
          keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets
          initialNumToRender={14}
          contentContainerStyle={styles.list}
          ListEmptyComponent={<ThemedText style={styles.empty}>{t('kinship.countryNone')}</ThemedText>}
          renderItem={({ item }) => (
            <SelectOption
              icon={flagOf(item[0])}
              label={countryName(item, i18n.language)}
              description={`+${item[1]}`}
              selected={item[0] === selectedIso}
              onPress={() => {
                onPick(item);
                close();
              }}
            />
          )}
        />
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  content: { flex: 1, paddingHorizontal: Spacing.md, gap: Spacing.sm },
  list: { gap: 2, paddingBottom: Spacing.lg },
  empty: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.sm,
    color: Palette.base400,
    textAlign: 'center',
    paddingVertical: Spacing.lg,
  },
});
