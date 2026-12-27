import { useEffect, useRef, useState } from 'react';
import { Alert, Animated, Pressable, type ScrollViewInstance, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Stack, useLocalSearchParams } from 'expo-router';

import { Ionicons } from '@expo/vector-icons';

import { HintedScrollView } from '@/components/more-below';
import { ThemedButton } from '@/components/themed-button';
import { ThemedText } from '@/components/themed-text';
import { BorderRadius, Fonts, FontSizes, Palette, Spacing } from '@/constants/theme';
import { AUDIO_AVAILABLE, type Repeat, REPEATS, useAyahAudio } from '@/hooks/use-ayah-audio';
import { useRangeTimings, useRangeVerses } from '@/hooks/use-memorization';
import { isRangeSaved, removeRangeAudio, saveRangeAudio } from '@/lib/memorize-offline';
import { saveSurahForOffline, toArabicNumerals } from '@/lib/quran-api';
import { asRanges, type AyahRange, ayahsIn, rangeText, surahName } from '@/lib/surahs';

// How much of each ayah is on show before it is tapped.
const MODES = ['shown', 'firstWord', 'hidden'] as const;
type Mode = (typeof MODES)[number];

// A mark that stands alone, such as the one that opens a quarter of a hizb, is not a word.
const LINE = 58;
// Where the list scrolls to for an ayah's card. The first ayah goes back to the very top, so
// the hint above it is not left half in view.
const startOf = (top: number) => (top < LINE ? 0 : top - Spacing.sm);
const isWord = (token: string) => /[\u0621-\u064a]/.test(token);
const firstWord = (text: string) => text.trim().split(/\s+/).find(isWord) ?? '';

/** One word of the ayah being recited: it fades in when it is reached and glows while it is said. */
function Word({
  text,
  lit,
  seen,
  onTop,
}: Readonly<{ text: string; lit: boolean; seen: boolean; onTop: (top: number) => void }>) {
  const [glow] = useState(() => new Animated.Value(lit ? 1 : 0));
  const [show] = useState(() => new Animated.Value(seen ? 1 : 0));
  useEffect(() => {
    Animated.timing(glow, { toValue: lit ? 1 : 0, duration: lit ? 150 : 450, useNativeDriver: false }).start();
  }, [glow, lit]);
  useEffect(() => {
    Animated.timing(show, { toValue: seen ? 1 : 0, duration: 250, useNativeDriver: false }).start();
  }, [show, seen]);
  return (
    <Animated.Text
      onLayout={(event) => onTop(event.nativeEvent.layout.y)}
      style={[
        styles.word,
        {
          opacity: show,
          color: glow.interpolate({ inputRange: [0, 1], outputRange: [Palette.white, Palette.accent] }),
        },
      ]}
    >
      {text}
    </Animated.Text>
  );
}

/**
 * The ayah being recited, word by word. `at` is the word being said; the first `shown` words
 * show anyway. `onLine` hears how far down the ayah the word being said is, when that changes.
 */
function RecitedAyah({
  text,
  ayah,
  at,
  shown,
  onLine,
}: Readonly<{ text: string; ayah: number; at: number; shown: number; onLine: (top: number) => void }>) {
  const tops = useRef<number[]>([]);
  const line = useRef(0);
  const heard = useRef(onLine);
  useEffect(() => {
    heard.current = onLine;
  });
  useEffect(() => {
    const top = tops.current[at];
    if (top === undefined || top === line.current) return;
    line.current = top;
    heard.current(top);
  }, [at]);
  const tokens = text.trim().split(/\s+/);
  // Each token's place among the words; a mark goes with the word before it.
  const places = tokens.reduce<number[]>(
    (all, token) => [...all, (all[all.length - 1] ?? -1) + (isWord(token) ? 1 : 0)],
    [],
  );
  return (
    <View style={styles.words}>
      {tokens.map((token, index) => (
        <Word
          key={index}
          text={token}
          lit={isWord(token) && places[index] === at}
          seen={Math.max(places[index], 0) < shown || places[index] <= at}
          onTop={(top) => {
            if (isWord(token)) tops.current[places[index]] = top;
          }}
        />
      ))}
      <ThemedText style={styles.word}>{`\u200f﴿${toArabicNumerals(ayah)}﴾`}</ThemedText>
    </View>
  );
}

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
  const timings = useRangeTimings(range);

  const [mode, setMode] = useState<Mode>('hidden');
  // Ayahs opened by a tap since the mode was last chosen.
  const [open, setOpen] = useState<number[]>([]);

  const sound = useAyahAudio(timings.data);
  const [repeat, setRepeat] = useState<Repeat>(1);
  const [gap, setGap] = useState(false);
  const playing = sound.now !== null;

  const [saved, setSaved] = useState(() => !!range && isRangeSaved(range));
  const [saving, setSaving] = useState<number | null>(null);
  const [saveFailed, setSaveFailed] = useState(false);
  const leaving = useRef({ cancelled: false });
  useEffect(() => {
    const signal = leaving.current;
    signal.cancelled = false;
    return () => {
      signal.cancelled = true;
    };
  }, []);

  async function save(target: AyahRange) {
    const signal = leaving.current;
    setSaveFailed(false);
    setSaving(0);
    try {
      await saveSurahForOffline(target.surah, ayahsIn(target.surah));
      await saveRangeAudio(target, setSaving, signal);
      if (!signal.cancelled) setSaved(isRangeSaved(target));
    } catch {
      if (!signal.cancelled) setSaveFailed(true);
    }
    if (!signal.cancelled) setSaving(null);
  }

  function unsave(target: AyahRange) {
    Alert.alert(t('memorization.practice.removeTitle'), t('memorization.practice.removeBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('memorization.practice.remove'),
        style: 'destructive',
        onPress: () => {
          sound.stop();
          removeRangeAudio(target);
          setSaved(false);
        },
      },
    ]);
  }

  // The ayah being recited is kept in sight.
  const scroller = useRef<ScrollViewInstance>(null);
  const tops = useRef<Record<number, number>>({});
  useEffect(() => {
    const top = sound.now === null ? undefined : tops.current[sound.now];
    if (top !== undefined) scroller.current?.scrollTo({ y: startOf(top), animated: true });
  }, [sound.now]);
  // In a long ayah the word being recited is kept in sight too, and a repeat goes back to its start.
  function followLine(ayah: number, line: number) {
    const top = tops.current[ayah];
    if (top === undefined) return;
    scroller.current?.scrollTo({ y: line >= 2 * LINE ? top + line - 2 * LINE : startOf(top), animated: true });
  }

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
            {range && AUDIO_AVAILABLE ? (
              <View style={styles.audio}>
                <Pressable
                  style={styles.listen}
                  onPress={() =>
                    sound.now === null
                      ? sound.play(
                          range.surah,
                          list.map((verse) => verse.verse_number),
                          repeat,
                          gap,
                        )
                      : sound.stop()
                  }
                  accessibilityRole="button"
                >
                  <Ionicons name={sound.now === null ? 'play' : 'stop'} size={16} color={Palette.white} />
                  <ThemedText style={styles.listenText}>
                    {t(sound.now === null ? 'memorization.practice.listen' : 'memorization.practice.stop')}
                  </ThemedText>
                </Pressable>
                {REPEATS.map((times) => (
                  <Pressable
                    key={times}
                    style={[styles.chip, repeat === times && styles.chipOn, playing && styles.off]}
                    onPress={() => setRepeat(times)}
                    disabled={playing}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: repeat === times }}
                    accessibilityLabel={t('memorization.practice.repeat', { count: times })}
                  >
                    <ThemedText style={[styles.chipText, repeat === times && styles.chipTextOn]}>{times}×</ThemedText>
                  </Pressable>
                ))}
                <Pressable
                  style={[styles.chip, styles.chipWide, gap && styles.chipOn, playing && styles.off]}
                  onPress={() => setGap(!gap)}
                  disabled={playing}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: gap }}
                >
                  <ThemedText style={[styles.chipText, gap && styles.chipTextOn]}>
                    {t('memorization.practice.gap')}
                  </ThemedText>
                </Pressable>
                <Pressable
                  style={[styles.chip, styles.chipWide, styles.save]}
                  onPress={() => (saved ? unsave(range) : save(range))}
                  disabled={saving !== null}
                  accessibilityRole="button"
                  accessibilityLabel={t(saved ? 'memorization.practice.saved' : 'memorization.practice.save')}
                >
                  <Ionicons
                    name={saved ? 'checkmark-circle' : 'cloud-download-outline'}
                    size={16}
                    color={saved ? Palette.primaryShade3 : Palette.base300}
                  />
                  <ThemedText style={styles.chipText}>
                    {saving !== null
                      ? t('memorization.practice.saving', { percent: Math.round(saving * 100) })
                      : t(saved ? 'memorization.practice.savedShort' : 'memorization.practice.saveShort')}
                  </ThemedText>
                </Pressable>
              </View>
            ) : null}
            {sound.failed ? <ThemedText style={styles.hint}>{t('memorization.practice.audioFailed')}</ThemedText> : null}
            {saveFailed ? <ThemedText style={styles.hint}>{t('memorization.practice.saveFailed')}</ThemedText> : null}
            {gap || sound.pausing ? (
              <ThemedText style={styles.hint}>{sound.waiting ? t('memorization.practice.yourTurn') : ' '}</ThemedText>
            ) : null}
            {AUDIO_AVAILABLE ? null : <ThemedText style={styles.hint}>{t('memorization.practice.audioNeedsUpdate')}</ThemedText>}

            <HintedScrollView
              scrollRef={scroller}
              contentContainerStyle={styles.list}
              showsVerticalScrollIndicator={false}
            >
              {mode === 'shown' ? null : <ThemedText style={styles.hint}>{t('memorization.practice.tapHint')}</ThemedText>}
              {list.map((verse) => {
                const shown = mode === 'shown' || open.includes(verse.verse_number);
                const current = sound.now === verse.verse_number;
                // Followed word by word while it is recited, when its timings are known.
                const followed = current && !!timings.data?.[verse.verse_number]?.length;
                return (
                  <View
                    key={verse.verse_number}
                    style={[styles.ayah, shown || followed ? null : styles.ayahHidden, current ? styles.ayahPlaying : null]}
                    onLayout={(event) => {
                      tops.current[verse.verse_number] = event.nativeEvent.layout.y;
                    }}
                  >
                    <Pressable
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
                      {followed ? (
                        <RecitedAyah
                          text={verse.text_uthmani}
                          ayah={verse.verse_number}
                          at={sound.word ?? -1}
                          shown={shown ? Infinity : mode === 'firstWord' ? 1 : 0}
                          onLine={(line) => followLine(verse.verse_number, line)}
                        />
                      ) : (
                        <ThemedText style={styles.arabic}>
                          {shown ? verse.text_uthmani : mode === 'firstWord' ? `${firstWord(verse.text_uthmani)} …` : '…'}
                          {`  ﴿${toArabicNumerals(verse.verse_number)}﴾`}
                        </ThemedText>
                      )}
                    </Pressable>
                    {range && AUDIO_AVAILABLE ? (
                      <Pressable
                        style={styles.ayahPlay}
                        hitSlop={8}
                        onPress={() =>
                          current
                            ? sound.stop()
                            : sound.play(range.surah, [verse.verse_number], repeat, gap)
                        }
                        accessibilityRole="button"
                        accessibilityLabel={t(
                          current ? 'memorization.practice.stopAyah' : 'memorization.practice.playAyah',
                          { ayah: verse.verse_number },
                        )}
                      >
                        <Ionicons
                          name={current ? 'stop-circle-outline' : 'play-circle-outline'}
                          size={24}
                          color={Palette.primaryShade3}
                        />
                      </Pressable>
                    ) : null}
                  </View>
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
  ayahPlaying: { borderWidth: 1, borderColor: Palette.primaryShade3 },
  ayahPlay: { alignSelf: 'flex-start' },
  off: { opacity: 0.45 },
  save: { flexDirection: 'row', gap: Spacing.xs },
  words: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    direction: 'rtl',
    columnGap: Spacing.sm,
  },
  word: { fontFamily: 'AmiriQuran', fontSize: 26, lineHeight: LINE, color: Palette.white },
  audio: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: Spacing.xs,
    marginHorizontal: Spacing.lg,
    marginBottom: Spacing.sm,
  },
  listen: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    backgroundColor: Palette.primary,
    borderRadius: BorderRadius.full,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
  },
  listenText: { fontFamily: Fonts.medium, fontSize: FontSizes.sm, color: Palette.white },
  chip: {
    minWidth: 40,
    alignItems: 'center',
    borderRadius: BorderRadius.full,
    backgroundColor: Palette.primaryShade1,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.sm,
  },
  chipWide: { paddingHorizontal: Spacing.md },
  chipOn: { backgroundColor: Palette.primaryShade3 },
  chipText: { fontFamily: Fonts.medium, fontSize: FontSizes.sm, color: Palette.base300 },
  chipTextOn: { color: Palette.white },
  arabic: {
    fontFamily: 'AmiriQuran',
    fontSize: 26,
    lineHeight: LINE,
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
