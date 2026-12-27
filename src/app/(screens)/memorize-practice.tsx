import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Stack, useLocalSearchParams } from 'expo-router';

import { HintedScrollView } from '@/components/more-below';
import { ThemedButton } from '@/components/themed-button';
import { ThemedText } from '@/components/themed-text';
import { BorderRadius, Fonts, FontSizes, Palette, Spacing } from '@/constants/theme';
import { useRangeVerses } from '@/hooks/use-memorization';
import { toArabicNumerals } from '@/lib/quran-api';
import { asRanges, type AyahRange, ayahsIn, rangeText, surahName } from '@/lib/surahs';

// How much of each ayah is on show before it is tapped.
const MODES = ['shown', 'firstWord', 'hidden'] as const;
type Mode = (typeof MODES)[number];

// The first real word: an ayah that opens a quarter of a hizb starts with that mark, not a word.
const firstWord = (text: string) => text.trim().split(/\s+/).find((token) => /[\u0621-\u064a]/.test(token)) ?? '';

export default function MemorizePracticeScreen() {
  const params = useLocalSearchParams<{ surah: string; from: string; to: string }>();
  const range =
    asRanges([{ surah: Number(params.surah), from: Number(params.from), to: Number(params.to) }])[0] ?? null;
  // A new range starts afresh, even when the screen is reused for it.
  return <Practice key={range ? `${range.surah}:${range.from}:${range.to}` : 'none'} range={range} />;
}

function Practice({ range }: Readonly<{ range: AyahRange | null }>) {
  const { t, i18n } = useTranslation();
  const insets = useSafeAreaInsets();
  const whole = !!range && range.from === 1 && range.to === ayahsIn(range.surah);
  const title = !range
    ? t('memorization.practice.title')
    : whole
      ? surahName(range.surah, i18n.language)
      : rangeText(range, i18n.language);
  const verses = useRangeVerses(range);

  const [mode, setMode] = useState<Mode>('hidden');
  // Ayahs opened by a tap since the mode was last chosen.
  const [open, setOpen] = useState<number[]>([]);

  const list = verses.data ?? [];
  const next = list.find((verse) => !open.includes(verse.verse_number));
  const toggle = (ayah: number) => setOpen(open.includes(ayah) ? open.filter((n) => n !== ayah) : [...open, ayah]);

  function choose(nextMode: Mode) {
    setMode(nextMode);
    setOpen([]);
  }

  return (
    <>
      <Stack.Screen options={{ title }} />
      <View style={styles.root}>
        <View style={styles.modes}>
          {MODES.map((item) => (
            <Pressable
              key={item}
              style={[styles.mode, mode === item && styles.modeOn]}
              onPress={() => choose(item)}
              accessibilityRole="radio"
              accessibilityState={{ checked: mode === item }}
            >
              <ThemedText style={[styles.modeText, mode === item && styles.modeTextOn]}>
                {t(`memorization.practice.${item}`)}
              </ThemedText>
            </Pressable>
          ))}
        </View>

        {!range ? (
          <ThemedText style={styles.note}>{t('memorization.practice.noRange')}</ThemedText>
        ) : verses.isLoading ? (
          <ThemedText style={styles.note}>{t('dashboard.loading')}</ThemedText>
        ) : verses.isError ? (
          <View style={styles.failed}>
            <ThemedText style={styles.note}>{t('memorization.practice.failed')}</ThemedText>
            <ThemedButton label={t('memorization.practice.retry')} onPress={() => verses.refetch()} fullWidth={false} />
          </View>
        ) : (
          <>
            <HintedScrollView contentContainerStyle={styles.list} showsVerticalScrollIndicator={false}>
              {mode === 'shown' ? null : <ThemedText style={styles.hint}>{t('memorization.practice.tapHint')}</ThemedText>}
              {list.map((verse) => {
                const shown = mode === 'shown' || open.includes(verse.verse_number);
                return (
                  <Pressable
                    key={verse.verse_number}
                    style={[styles.ayah, shown ? null : styles.ayahHidden]}
                    onPress={() => toggle(verse.verse_number)}
                    disabled={mode === 'shown'}
                    accessibilityRole={mode === 'shown' ? 'text' : 'button'}
                    accessibilityLabel={
                      mode === 'shown'
                        ? undefined
                        : t(shown ? 'memorization.practice.hideAyah' : 'memorization.practice.showAyah', {
                            ayah: verse.verse_number,
                          })
                    }
                  >
                    <ThemedText style={styles.arabic}>
                      {shown ? verse.text_uthmani : mode === 'firstWord' ? `${firstWord(verse.text_uthmani)} …` : '…'}
                      {`  ﴿${toArabicNumerals(verse.verse_number)}﴾`}
                    </ThemedText>
                  </Pressable>
                );
              })}
            </HintedScrollView>

            {mode === 'shown' ? null : (
              <View style={[styles.footer, { paddingBottom: insets.bottom + Spacing.md }]}>
                {next ? (
                  <ThemedButton
                    label={t('memorization.practice.revealNext')}
                    onPress={() => setOpen([...open, next.verse_number])}
                  />
                ) : (
                  <ThemedButton label={t('memorization.practice.hideAll')} onPress={() => setOpen([])} />
                )}
              </View>
            )}
          </>
        )}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Palette.background },
  modes: {
    flexDirection: 'row',
    gap: Spacing.xs,
    marginHorizontal: Spacing.lg,
    marginVertical: Spacing.sm,
    padding: Spacing.xs,
    borderRadius: BorderRadius.lg,
    backgroundColor: Palette.primaryShade1,
  },
  mode: { flex: 1, alignItems: 'center', paddingVertical: Spacing.sm, borderRadius: BorderRadius.md },
  modeOn: { backgroundColor: Palette.primary },
  modeText: { fontFamily: Fonts.medium, fontSize: FontSizes.sm, color: Palette.base300, textAlign: 'center' },
  modeTextOn: { color: Palette.white },
  list: { paddingHorizontal: Spacing.lg, paddingBottom: Spacing.xl, gap: Spacing.sm },
  hint: { fontFamily: Fonts.regular, fontSize: FontSizes.sm, color: Palette.base400, textAlign: 'center' },
  note: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.sm,
    color: Palette.base400,
    textAlign: 'center',
    padding: Spacing.lg,
  },
  failed: { alignItems: 'center', gap: Spacing.sm },
  ayah: {
    borderRadius: BorderRadius.lg,
    backgroundColor: Palette.primaryShade1,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
  },
  ayahHidden: { opacity: 0.7 },
  arabic: {
    fontFamily: 'AmiriQuran',
    fontSize: 26,
    lineHeight: 58,
    color: Palette.white,
    textAlign: 'center',
    writingDirection: 'rtl',
  },
  footer: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm,
    backgroundColor: Palette.background,
  },
});
