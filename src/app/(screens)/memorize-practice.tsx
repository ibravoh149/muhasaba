import { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Animated, AppState, Pressable, type ScrollViewInstance, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { File, Paths } from 'expo-file-system';
import * as Notifications from 'expo-notifications';
import { Stack, useLocalSearchParams } from 'expo-router';

import { Ionicons } from '@expo/vector-icons';

import { reciterNameKey, ReciterSheet } from '@/components/memorization/reciter-sheet';
import { HintedScrollView } from '@/components/more-below';
import { ThemedButton } from '@/components/themed-button';
import { ThemedText } from '@/components/themed-text';
import { BorderRadius, Fonts, FontSizes, Palette, Spacing } from '@/constants/theme';
import { AUDIO_AVAILABLE, type Repeat, REPEATS, useAyahAudio } from '@/hooks/use-ayah-audio';
import { useRangeTimings, useRangeVerses } from '@/hooks/use-memorization';
import { useRecitation, VOICE_AVAILABLE } from '@/hooks/use-recitation';
import { useReciter } from '@/hooks/use-reciter';
import { isRangeSaved, removeOldSaves, removeRangeAudio, saveRangeAudio } from '@/lib/memorize-offline';
import { saveSurahForOffline, saveTimingsForOffline, toArabicNumerals } from '@/lib/quran-api';
import { asRanges, type AyahRange, ayahsIn, rangeText, surahName } from '@/lib/surahs';

// How much of each ayah is on show before it is tapped.
const MODES = ['shown', 'firstWord', 'hidden'] as const;
type Mode = (typeof MODES)[number];

// A mark that stands alone, such as the one that opens a quarter of a hizb, is not a word.
const AWAY_NOTICE = 'memorize-practice-away';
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
  marked,
  onTop,
}: Readonly<{ text: string; lit: boolean; seen: boolean; marked: boolean; onTop: (top: number) => void }>) {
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
        marked ? styles.marked : null,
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
  lit,
  seen,
  marked,
  onLine,
}: Readonly<{
  text: string;
  ayah: number;
  at: number;
  shown: number;
  /** The word to light when it is not `at`: nothing before it is shown because of it. */
  lit?: number;
  /** Words to show wherever they are in the ayah, by their place in it. */
  seen?: readonly number[];
  /** The words to mark as possibly wrong, by their place in the ayah. */
  marked?: readonly number[];
  onLine: (top: number) => void;
}>) {
  const tops = useRef<number[]>([]);
  const line = useRef(0);
  const heard = useRef(onLine);
  useEffect(() => {
    heard.current = onLine;
  });
  useEffect(() => {
    const top = tops.current[lit ?? at];
    if (top === undefined || top === line.current) return;
    line.current = top;
    heard.current(top);
  }, [at, lit]);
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
          lit={isWord(token) && places[index] === (lit ?? at)}
          seen={Math.max(places[index], 0) < shown || places[index] <= at || !!seen?.includes(places[index])}
          marked={isWord(token) && !!marked?.includes(places[index])}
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
  const [reciter, setReciter] = useReciter();
  const [choosingReciter, setChoosingReciter] = useState(false);
  const timings = useRangeTimings(reciter, range);

  // Leaving the app in the middle of practising leaves a reminder that opens this range again.
  const rangeLabel = range ? rangeText(range, i18n.language) : '';
  useEffect(() => {
    if (!range) return;
    const clear = () => {
      Notifications.cancelScheduledNotificationAsync(AWAY_NOTICE).catch(() => {});
      Notifications.dismissNotificationAsync(AWAY_NOTICE).catch(() => {});
    };
    const watching = AppState.addEventListener('change', (state) => {
      if (state === 'active') clear();
      if (state !== 'background') return;
      Notifications.scheduleNotificationAsync({
        identifier: AWAY_NOTICE,
        content: {
          title: t('memorization.practice.awayTitle'),
          body: t('memorization.practice.awayBody', { range: rangeLabel }),
          data: { type: 'memorize_practice', surah: range.surah, from: range.from, to: range.to },
        },
        trigger: null,
      }).catch(() => {});
    });
    return () => {
      watching.remove();
      clear();
    };
  }, [range, rangeLabel, t]);

  const [mode, setMode] = useState<Mode>('hidden');
  // Ayahs opened by a tap since the mode was last chosen.
  const [open, setOpen] = useState<number[]>([]);

  const sound = useAyahAudio(timings.data);
  const [repeat, setRepeat] = useState<Repeat>(1);
  const [gap, setGap] = useState(false);
  const playing = sound.now !== null;
  const voice = useRecitation(range);
  const reciting = voice.status === 'listening';
  // The ayah being heard from the recording, or the one the reciter has reached.
  const nowAyah = sound.now ?? voice.at?.ayah ?? null;

  // Counts the saves and removals, so what is on the phone is looked up again after each.
  const [stored, setStored] = useState(0);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const saved = useMemo(() => !!range && isRangeSaved(reciter, range), [reciter, range, stored]);
  const [saving, setSaving] = useState<number | null>(null);
  // The ayah whose recording is being fetched to play it alone.
  const [fetching, setFetching] = useState<number | null>(null);
  const [saveFailed, setSaveFailed] = useState(false);
  const leaving = useRef({ cancelled: false });
  useEffect(() => {
    const signal = leaving.current;
    signal.cancelled = false;
    removeOldSaves();
    return () => {
      signal.cancelled = true;
    };
  }, []);

  /** Puts the range on the phone: its text, the reciter's recording and word timings. Tells whether it is all there. */
  async function save(target: AyahRange) {
    const signal = leaving.current;
    setSaveFailed(false);
    setSaving(0);
    let done = false;
    try {
      await saveSurahForOffline(target.surah, ayahsIn(target.surah));
      await saveTimingsForOffline(reciter, target.surah, ayahsIn(target.surah));
      await saveRangeAudio(reciter, target, setSaving, signal);
      done = !signal.cancelled && isRangeSaved(reciter, target);
    } catch {
      if (!signal.cancelled) setSaveFailed(true);
    }
    if (!signal.cancelled) {
      setSaving(null);
      setStored((count) => count + 1);
    }
    return done;
  }

  function unsave(target: AyahRange) {
    Alert.alert(t('memorization.practice.removeTitle'), t('memorization.practice.removeBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('memorization.practice.remove'),
        style: 'destructive',
        onPress: () => {
          sound.stop();
          removeRangeAudio(reciter, target);
          setStored((count) => count + 1);
        },
      },
    ]);
  }

  // The recording is put on the phone first and played from there.
  async function listen(target: AyahRange, ayahs: number[]) {
    if (playing) {
      sound.stop();
      return;
    }
    voice.stop();
    if (saved || (await save(target))) sound.play(reciter, target.surah, ayahs, repeat, gap);
  }

  async function playOne(target: AyahRange, ayah: number) {
    if (sound.now === ayah) {
      sound.stop();
      return;
    }
    const signal = leaving.current;
    voice.stop();
    setSaveFailed(false);
    setFetching(ayah);
    try {
      await saveRangeAudio(reciter, { surah: target.surah, from: ayah, to: ayah }, () => {}, signal);
      if (!signal.cancelled) sound.play(reciter, target.surah, [ayah], repeat, gap);
    } catch {
      if (!signal.cancelled) setSaveFailed(true);
    }
    if (!signal.cancelled) setFetching(null);
  }

  // The ayah being recited is kept in sight.
  const scroller = useRef<ScrollViewInstance>(null);
  const tops = useRef<Record<number, number>>({});
  // The ayah being recited and how far down it the word being said is.
  const spot = useRef<{ ayah: number | null; line: number }>({ ayah: null, line: 0 });
  function keepInSight() {
    const { ayah, line } = spot.current;
    const top = ayah === null ? undefined : tops.current[ayah];
    if (top === undefined) return;
    scroller.current?.scrollTo({ y: line >= 2 * LINE ? top + line - 2 * LINE : startOf(top), animated: true });
  }
  const sight = useRef(keepInSight);
  useEffect(() => {
    sight.current = keepInSight;
  });
  useEffect(() => {
    spot.current = { ayah: nowAyah, line: 0 };
    // The cards are given a moment to take their new sizes: the one just recited shrinks back.
    const settled = setTimeout(() => sight.current(), 80);
    return () => clearTimeout(settled);
  }, [nowAyah]);
  // In a long ayah the word being recited is kept in sight too, and a repeat goes back to its start.
  function followLine(ayah: number, line: number) {
    if (spot.current.ayah !== ayah) return;
    spot.current.line = line;
    keepInSight();
  }
  // A hidden ayah is taller while it is recited and shrinks back after, which moves the ones below it.
  function placeCard(ayah: number, top: number) {
    const moved = tops.current[ayah] !== top;
    tops.current[ayah] = top;
    if (moved && spot.current.ayah === ayah) keepInSight();
  }

  const list = verses.data ?? [];
  const next = list.find((verse) => !open.includes(verse.verse_number));
  const toggle = (ayah: number) => setOpen(open.includes(ayah) ? open.filter((n) => n !== ayah) : [...open, ayah]);

  function recite() {
    if (voice.status === 'listening' || voice.status === 'getting') {
      voice.stop();
      return;
    }
    sound.stop();
    voice.start();
  }

  /** A word's place among our words of an ayah, from its place in the listener's own count of them. */
  function placeIn(ayah: number, ours: number, word: number) {
    const theirs = voice.wordsIn(ayah);
    return theirs > 0 && theirs !== ours ? Math.min(ours - 1, Math.round((word * ours) / theirs)) : word;
  }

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
                  style={[styles.listen, saving !== null && styles.off]}
                  onPress={() =>
                    listen(
                      range,
                      list.map((verse) => verse.verse_number),
                    )
                  }
                  disabled={saving !== null}
                  accessibilityRole="button"
                >
                  <Ionicons
                    name={saving !== null ? 'cloud-download-outline' : playing ? 'stop' : 'play'}
                    size={16}
                    color={Palette.white}
                  />
                  <ThemedText style={styles.listenText}>
                    {saving !== null
                      ? t('memorization.practice.saving', { percent: Math.round(saving * 100) })
                      : t(playing ? 'memorization.practice.stop' : 'memorization.practice.listen')}
                  </ThemedText>
                </Pressable>
                {VOICE_AVAILABLE ? (
                  <Pressable
                    style={[styles.listen, styles.recite, (playing || saving !== null) && styles.off]}
                    onPress={recite}
                    // Development builds only: a long press listens to Documents/voice-test.wav instead of the microphone.
                    onLongPress={__DEV__ ? () => voice.startFile(new File(Paths.document, 'voice-test.wav').uri) : undefined}
                    disabled={playing || saving !== null}
                    accessibilityRole="button"
                  >
                    <Ionicons
                      name={reciting ? 'stop' : voice.status === 'getting' ? 'hourglass-outline' : 'mic'}
                      size={16}
                      color={Palette.white}
                    />
                    <ThemedText style={styles.listenText}>
                      {voice.status === 'getting' && voice.progress !== null
                        ? t('memorization.practice.voiceGetting', { percent: Math.round(voice.progress * 100) })
                        : t(reciting ? 'memorization.practice.stop' : 'memorization.practice.recite')}
                    </ThemedText>
                  </Pressable>
                ) : null}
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
                  style={[styles.chip, styles.chipWide, styles.save, (playing || saving !== null) && styles.off]}
                  onPress={() => setChoosingReciter(true)}
                  disabled={playing || saving !== null}
                  accessibilityRole="button"
                  accessibilityLabel={t('memorization.practice.reciterNow', { name: t(reciterNameKey(reciter)) })}
                >
                  <Ionicons name="mic-outline" size={16} color={Palette.base300} />
                  <ThemedText style={styles.chipText}>{t(reciterNameKey(reciter))}</ThemedText>
                </Pressable>
                <Pressable
                  style={[styles.chip, styles.chipWide, styles.save, saving !== null && styles.off]}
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
                    {t(saved ? 'memorization.practice.savedShort' : 'memorization.practice.saveShort')}
                  </ThemedText>
                </Pressable>
              </View>
            ) : null}
            {sound.failed ? <ThemedText style={styles.hint}>{t('memorization.practice.audioFailed')}</ThemedText> : null}
            {voice.status === 'failed' ? (
              <ThemedText style={[styles.hint, styles.hintInset]}>{t('memorization.practice.voiceFailed')}</ThemedText>
            ) : null}
            {voice.status === 'denied' ? (
              <ThemedText style={[styles.hint, styles.hintInset]}>{t('memorization.practice.voiceDenied')}</ThemedText>
            ) : null}
            {reciting ? (
              <ThemedText style={[styles.hint, styles.hintInset]}>
                {t(voice.elsewhere ? 'memorization.practice.voiceElsewhere' : 'memorization.practice.voiceHint')}
              </ThemedText>
            ) : null}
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
                const current = nowAyah === verse.verse_number;
                // Followed word by word while it is recited, when its timings are known.
                const heard = sound.now === null ? voice.heard[verse.verse_number] : undefined;
                const voiced = reciting || !!heard?.length;
                const followed = voiced || (current && !!timings.data?.[verse.verse_number]?.length);
                const ours = verse.text_uthmani.trim().split(/\s+/).filter(isWord).length;
                const place = (word: number) => placeIn(verse.verse_number, ours, word);
                return (
                  <View
                    key={verse.verse_number}
                    style={[styles.ayah, shown || followed ? null : styles.ayahHidden, current ? styles.ayahPlaying : null]}
                    onLayout={(event) => placeCard(verse.verse_number, event.nativeEvent.layout.y)}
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
                          at={voiced ? -1 : (sound.word ?? -1)}
                          lit={voiced && current && voice.at ? place(voice.at.word) : undefined}
                          shown={shown ? Infinity : mode === 'firstWord' ? 1 : 0}
                          seen={voiced ? heard?.map(place) : undefined}
                          marked={
                            voiced
                              ? voice.marks
                                  .filter((mark) => mark.ayah === verse.verse_number)
                                  .map((mark) => place(mark.word))
                              : undefined
                          }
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
                        onPress={() => playOne(range, verse.verse_number)}
                        disabled={saving !== null || fetching !== null}
                        accessibilityRole="button"
                        accessibilityLabel={t(
                          sound.now === verse.verse_number ? 'memorization.practice.stopAyah' : 'memorization.practice.playAyah',
                          { ayah: verse.verse_number },
                        )}
                      >
                        <Ionicons
                          name={
                            fetching === verse.verse_number
                              ? 'cloud-download-outline'
                              : sound.now === verse.verse_number
                                ? 'stop-circle-outline'
                                : 'play-circle-outline'
                          }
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
      <ReciterSheet
        visible={choosingReciter}
        reciter={reciter}
        onChoose={setReciter}
        onClose={() => setChoosingReciter(false)}
      />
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
  hintInset: { marginHorizontal: Spacing.lg },
  marked: { textDecorationLine: 'underline', textDecorationColor: Palette.danger },
  recite: { backgroundColor: Palette.primaryShade3 },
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
