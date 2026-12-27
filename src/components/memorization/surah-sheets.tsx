import { useState } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Ionicons } from '@expo/vector-icons';

import { BottomSheet } from '@/components/bottom-sheet';
import { SelectOption } from '@/components/select-option';
import { ThemedButton } from '@/components/themed-button';
import { ThemedInput } from '@/components/themed-input';
import { ThemedText } from '@/components/themed-text';
import { BorderRadius, Fonts, FontSizes, Palette, Spacing } from '@/constants/theme';
import { type AyahRange, ayahsIn, JUZ_AMMA_FIRST, searchSurahs, SURAH_COUNT, surahName } from '@/lib/surahs';

function SurahList({
  query,
  onQuery,
  isSelected,
  onPress,
  multiSelect = false,
}: Readonly<{
  query: string;
  onQuery: (text: string) => void;
  isSelected: (surah: number) => boolean;
  onPress: (surah: number) => void;
  multiSelect?: boolean;
}>) {
  const { t, i18n } = useTranslation();
  return (
    <>
      <ThemedInput
        placeholder={t('memorization.searchSurah')}
        accessibilityLabel={t('memorization.searchSurah')}
        value={query}
        onChangeText={onQuery}
        autoCorrect={false}
      />
      <FlatList
        data={searchSurahs(query)}
        keyExtractor={(surah) => String(surah)}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        automaticallyAdjustKeyboardInsets
        initialNumToRender={14}
        contentContainerStyle={styles.list}
        ListEmptyComponent={<ThemedText style={styles.empty}>{t('memorization.noSurah')}</ThemedText>}
        renderItem={({ item }) => (
          <SelectOption
            multiSelect={multiSelect}
            label={`${item}. ${surahName(item, i18n.language)}`}
            description={t('memorization.ayahs', { count: ayahsIn(item) })}
            selected={isSelected(item)}
            onPress={() => onPress(item)}
          />
        )}
      />
    </>
  );
}

/** The surahs someone knew by heart before starting: any number of them. */
export function KnownSurahsSheet({
  visible,
  selected,
  onChange,
  onClose,
}: Readonly<{
  visible: boolean;
  selected: number[];
  onChange: (surahs: number[]) => void;
  onClose: () => void;
}>) {
  const { t } = useTranslation();
  const [query, setQuery] = useState('');
  const juzAmma = Array.from({ length: SURAH_COUNT - JUZ_AMMA_FIRST + 1 }, (_v, i) => JUZ_AMMA_FIRST + i);
  const allOfIt = juzAmma.every((surah) => selected.includes(surah));

  function close() {
    setQuery('');
    onClose();
  }

  const toggle = (surah: number) =>
    onChange(selected.includes(surah) ? selected.filter((s) => s !== surah) : [...selected, surah].sort((a, b) => a - b));

  return (
    <BottomSheet visible={visible} onClose={close} title={t('memorization.setup.known')} maxHeight="90%">
      <View style={styles.content}>
        <SelectOption
          multiSelect
          label={t('memorization.setup.juzAmma')}
          selected={allOfIt}
          onPress={() =>
            onChange(
              allOfIt
                ? selected.filter((s) => s < JUZ_AMMA_FIRST)
                : [...new Set([...selected, ...juzAmma])].sort((a, b) => a - b),
            )
          }
        />
        <SurahList
          multiSelect
          query={query}
          onQuery={setQuery}
          isSelected={(surah) => selected.includes(surah)}
          onPress={toggle}
        />
        <ThemedButton label={t('memorization.done')} onPress={close} fullWidth />
      </View>
    </BottomSheet>
  );
}

export function Stepper({
  label,
  value,
  text,
  min,
  max,
  onChange,
}: Readonly<{
  label?: string;
  value: number;
  /** Shown in place of the bare number. */
  text?: string;
  min: number;
  max: number;
  onChange: (next: number) => void;
}>) {
  const { t } = useTranslation();
  const move = (by: number) => onChange(Math.max(min, Math.min(max, value + by)));
  const button = (by: number) => {
    const off = by < 0 ? value <= min : value >= max;
    return (
      <Pressable
        style={[styles.step, Math.abs(by) > 1 && styles.stepWide, off && styles.stepOff]}
        disabled={off}
        onPress={() => move(by)}
        accessibilityRole="button"
        accessibilityLabel={t(by < 0 ? 'memorization.log.less' : 'memorization.log.more', { count: Math.abs(by) })}
      >
        {Math.abs(by) > 1 ? (
          <ThemedText style={styles.stepText}>{by > 0 ? `+${by}` : by}</ThemedText>
        ) : (
          <Ionicons name={by < 0 ? 'remove' : 'add'} size={20} color={Palette.white} />
        )}
      </Pressable>
    );
  };

  return (
    <View style={styles.stepBlock}>
      {label ? <ThemedText style={styles.stepLabel}>{label}</ThemedText> : null}
      <View style={styles.stepper}>
        {button(-10)}
        {button(-1)}
        <ThemedText style={[styles.count, text ? styles.countText : null]}>{text ?? value}</ThemedText>
        {button(1)}
        {button(10)}
      </View>
    </View>
  );
}

/** One run of ayahs: first the surah, then where it starts and ends. */
export function RangeSheet({
  visible,
  title,
  firstSpan,
  addLabel,
  onAdd,
  onClose,
}: Readonly<{
  visible: boolean;
  title: string;
  /** How many ayahs a newly picked surah starts with; the whole surah when left out. */
  firstSpan?: number;
  /** The button's words when the range is not being added to a list. */
  addLabel?: string;
  onAdd: (range: AyahRange) => void;
  onClose: () => void;
}>) {
  const { t, i18n } = useTranslation();
  const [query, setQuery] = useState('');
  const [range, setRange] = useState<AyahRange | null>(null);

  function close() {
    setQuery('');
    setRange(null);
    onClose();
  }

  const last = range ? ayahsIn(range.surah) : 0;

  return (
    <BottomSheet visible={visible} onClose={close} title={title} maxHeight="90%">
      <View style={styles.content}>
        {range ? (
          <>
            <Pressable style={styles.picked} onPress={() => setRange(null)} accessibilityRole="button">
              <View style={styles.pickedText}>
                <ThemedText style={styles.pickedName}>
                  {range.surah}. {surahName(range.surah, i18n.language)}
                </ThemedText>
                <ThemedText style={styles.pickedHint}>{t('memorization.ayahs', { count: last })}</ThemedText>
              </View>
              <ThemedText style={styles.change}>{t('memorization.log.changeSurah')}</ThemedText>
            </Pressable>
            <Stepper
              label={t('memorization.log.from')}
              value={range.from}
              min={1}
              max={last}
              onChange={(from) => setRange({ ...range, from, to: Math.max(from, range.to) })}
            />
            <Stepper
              label={t('memorization.log.to')}
              value={range.to}
              min={1}
              max={last}
              onChange={(to) => setRange({ ...range, to, from: Math.min(range.from, to) })}
            />
            <Pressable
              style={styles.whole}
              onPress={() => setRange({ ...range, from: 1, to: last })}
              accessibilityRole="button"
            >
              <ThemedText style={styles.change}>{t('memorization.log.wholeSurah')}</ThemedText>
            </Pressable>
            <ThemedButton
              label={addLabel ?? t('memorization.log.addCount', { count: range.to - range.from + 1 })}
              onPress={() => {
                onAdd(range);
                close();
              }}
              fullWidth
            />
          </>
        ) : (
          <SurahList
            query={query}
            onQuery={setQuery}
            isSelected={() => false}
            onPress={(surah) => setRange({ surah, from: 1, to: Math.min(ayahsIn(surah), firstSpan ?? ayahsIn(surah)) })}
          />
        )}
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  content: { flex: 1, paddingHorizontal: Spacing.md, gap: Spacing.sm, paddingBottom: Spacing.md },
  list: { gap: 2, paddingBottom: Spacing.lg },
  empty: { fontFamily: Fonts.regular, fontSize: FontSizes.sm, color: Palette.base400, textAlign: 'center' },
  picked: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
    backgroundColor: Palette.primaryShade1,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
  },
  pickedText: { flex: 1, gap: 2 },
  pickedName: { fontFamily: Fonts.semiBold, fontSize: FontSizes.md, color: Palette.white },
  pickedHint: { fontFamily: Fonts.regular, fontSize: FontSizes.sm, color: Palette.base400 },
  change: { fontFamily: Fonts.medium, fontSize: FontSizes.sm, color: Palette.primaryShade3 },
  whole: { alignSelf: 'center', paddingVertical: Spacing.sm, paddingHorizontal: Spacing.md },
  stepBlock: { gap: Spacing.xs },
  stepLabel: { fontFamily: Fonts.medium, fontSize: FontSizes.sm, color: Palette.base300 },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.xs,
    backgroundColor: Palette.primaryShade1,
    borderRadius: BorderRadius.lg,
    padding: Spacing.sm,
  },
  step: {
    width: 44,
    height: 44,
    borderRadius: BorderRadius.full,
    backgroundColor: Palette.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepWide: { width: 52 },
  stepOff: { opacity: 0.35 },
  stepText: { fontFamily: Fonts.semiBold, fontSize: FontSizes.sm, color: Palette.white },
  countText: { fontSize: FontSizes.lg },
  count: { flex: 1, textAlign: 'center', fontFamily: Fonts.semiBold, fontSize: FontSizes.xl, color: Palette.white },
});
