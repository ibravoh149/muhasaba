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
import { warnFeedback } from '@/lib/device-extras';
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
  tone,
  onTop,
}: Readonly<{
  text: string;
  lit: boolean;
  seen: boolean;
  /** `marked`: possibly said wrong. `peeked`: shown on request, not recited. */
  tone?: 'marked' | 'peeked';
  onTop: (top: number) => void;
}>) {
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
        tone === 'marked' ? styles.marked : tone === 'peeked' ? styles.peeked : null,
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
  peeked,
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
  /** The words shown on request, by their place in the ayah. */
  peeked?: readonly number[];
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
          seen={
            Math.max(places[index], 0) < shown ||
            places[index] <= at ||
            !!seen?.includes(places[index]) ||
            !!peeked?.includes(places[index])
          }
          tone={
            !isWord(token)
              ? undefined
              : marked?.includes(places[index])
                ? 'marked'
                : peeked?.includes(places[index])
                  ? 'peeked'
                  : undefined
          }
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
  // Reciting has the screen to itself, from the tap until it is stopped.
  const inRecite = reciting || voice.status === 'getting';
  // Words shown on request while reciting: the ayah and the word's place among our words of it.
  const [peeks, setPeeks] = useState<{ ayah: number; word: number }[]>([]);
  const [took, setTook] = useState({ from: 0, to: 0 });
  const [summing, setSumming] = useState(false);
  const mistakes = voice.marks.length;
  useEffect(() => {
    if (mistakes > 0) warnFeedback();
  }, [mistakes]);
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

  const wordsOf = (ayah: number) =>
    list
      .find((verse) => verse.verse_number === ayah)
      ?.text_uthmani.trim()
      .split(/\s+/)
      .filter(isWord) ?? [];

  function recite() {
    sound.stop();
    setOpen([]);
    setPeeks([]);
    setSumming(false);
    setTook({ from: Date.now(), to: 0 });
    voice.start();
  }

  function stopReciting() {
    const begun = reciting;
    voice.stop();
    setTook({ from: took.from, to: Date.now() });
    // Stopped before it had begun to listen, there is nothing to sum up.
    setSumming(begun);
  }

  // Leaving the app stops the listening: what was recited until then is summed up on coming back.
  const away = useRef(() => {});
  useEffect(() => {
    away.current = () => {
      if (!reciting) return;
      setTook({ from: took.from, to: Date.now() });
      setSumming(true);
    };
  });
  useEffect(() => {
    const watching = AppState.addEventListener('change', (state) => {
      if (state === 'background') away.current();
    });
    return () => watching.remove();
  }, []);

  function reciteAfresh() {
    setPeeks([]);
    setTook({ from: Date.now(), to: 0 });
    voice.restart();
  }

  function endSummary() {
    setSumming(false);
    setPeeks([]);
    voice.clear();
  }

  /** A word's place among our words of an ayah, from its place in the listener's own count of them. */
  function placeIn(ayah: number, ours: number, word: number) {
    const theirs = voice.wordsIn(ayah);
    return theirs > 0 && theirs !== ours ? Math.min(ours - 1, Math.round((word * ours) / theirs)) : word;
  }

  /** The places among our words of an ayah that have been heard. */
  const heardIn = (ayah: number) => {
    const ours = wordsOf(ayah).length;
    return (voice.heard[ayah] ?? []).map((word) => placeIn(ayah, ours, word));
  };

  /** Shows the word after the one heard last, or the first one not heard yet. */
  function peek() {
    const known = (ayah: number, word: number) =>
      heardIn(ayah).includes(word) || peeks.some((item) => item.ayah === ayah && item.word === word);
    const from = voice.at ? { ayah: voice.at.ayah, word: placeIn(voice.at.ayah, wordsOf(voice.at.ayah).length, voice.at.word) + 1 } : null;
    for (const verse of list) {
      const ayah = verse.verse_number;
      if (from && ayah < from.ayah) continue;
      const count = wordsOf(ayah).length;
      for (let word = from && ayah === from.ayah ? from.word : 0; word < count; word++) {
        if (known(ayah, word)) continue;
        setPeeks([...peeks, { ayah, word }]);
        return;
      }
    }
  }

  const total = list.reduce((sum, verse) => sum + wordsOf(verse.verse_number).length, 0);
  const recited = list.reduce(
    (sum, verse) =>
      sum +
      new Set(heardIn(verse.verse_number)).size -
      peeks.filter((item) => item.ayah === verse.verse_number && heardIn(item.ayah).includes(item.word)).length,
    0,
  );
  const seconds = Math.max(0, Math.round((took.to - took.from) / 1000));
  // One row for each ayah's doubted words and one for its peeked words, in the ayah's order.
  const rowsOf = (items: { ayah: number; word: number }[], peeked: boolean) =>
    list.flatMap((verse) => {
      const words = wordsOf(verse.verse_number);
      const places = [...new Set(items.filter((item) => item.ayah === verse.verse_number).map((item) => item.word))];
      if (places.length === 0) return [];
      const text = places
        .sort((a, b) => a - b)
        .map((place, index, all) => `${index > 0 && place > all[index - 1] + 1 ? '… ' : ''}${words[place] ?? ''}`)
        .join(' ');
      return [{ ayah: verse.verse_number, text, peeked }];
    });
  const missed = rowsOf(
    voice.marks.map((mark) => ({ ayah: mark.ayah, word: placeIn(mark.ayah, wordsOf(mark.ayah).length, mark.word) })),
    false,
  );
  const shownOnRequest = rowsOf(peeks, true);

  function choose(nextMode: Mode) {
    setMode(nextMode);
    setOpen([]);
  }

  return (
    <>
      <Stack.Screen options={{ title }} />
      <View style={styles.root}>
        <View style={[styles.modes, inRecite || summing ? styles.gone : null]}>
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
        ) : summing ? (
          <HintedScrollView contentContainerStyle={styles.list} showsVerticalScrollIndicator={false}>
            <View style={styles.summary}>
              <ThemedText style={styles.summaryTitle}>
                {t(
                  recited >= total && mistakes === 0 && peeks.length === 0
                    ? 'memorization.practice.summaryPerfect'
                    : recited >= total * 0.8
                      ? 'memorization.practice.summaryNearly'
                      : 'memorization.practice.summaryPart',
                )}
              </ThemedText>
              <ThemedText style={styles.summaryText}>
                {t('memorization.practice.summaryHeard', { heard: recited, total })}
              </ThemedText>
              <View style={styles.stats}>
                {(
                  [
                    ['statMistakes', String(mistakes)],
                    ['statPeeks', String(peeks.length)],
                    ['statTime', `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`],
                  ] as const
                ).map(([key, value]) => (
                  <View key={key} style={styles.stat}>
                    <ThemedText style={styles.statValue}>{value}</ThemedText>
                    <ThemedText style={styles.statLabel}>{t(`memorization.practice.${key}`)}</ThemedText>
                  </View>
                ))}
              </View>
            </View>
            {[...missed, ...shownOnRequest].map((item, index) => (
              <Pressable
                key={index}
                style={styles.missed}
                onPress={() => range && playOne(range, item.ayah)}
                disabled={!AUDIO_AVAILABLE || fetching !== null}
                accessibilityRole="button"
              >
                <View style={styles.missedText}>
                  <ThemedText style={styles.missedTitle}>
                    {t(item.peeked ? 'memorization.practice.peekedWord' : 'memorization.practice.doubtedWord', {
                      ayah: item.ayah,
                    })}
                  </ThemedText>
                  {AUDIO_AVAILABLE ? (
                    <ThemedText style={styles.statLabel}>
                      {t(sound.now === item.ayah ? 'memorization.practice.hearing' : 'memorization.practice.tapToHear')}
                    </ThemedText>
                  ) : null}
                </View>
                <ThemedText style={[styles.missedWord, item.peeked ? styles.peeked : styles.markedText]}>
                  {item.text}
                </ThemedText>
              </Pressable>
            ))}
            <ThemedButton label={t('memorization.practice.reciteAgain')} onPress={recite} />
            <Pressable style={styles.plain} onPress={endSummary} accessibilityRole="button">
              <ThemedText style={styles.plainText}>{t('memorization.practice.summaryDone')}</ThemedText>
            </Pressable>
          </HintedScrollView>
        ) : (
          <>
            {range && VOICE_AVAILABLE && !inRecite ? (
              <Pressable
                style={[styles.reciteBig, (playing || saving !== null) && styles.off]}
                onPress={recite}
                // Development builds only: a long press listens to Documents/voice-test.wav instead of the microphone.
                onLongPress={__DEV__ ? () => voice.startFile(new File(Paths.document, 'voice-test.wav').uri) : undefined}
                disabled={playing || saving !== null}
                accessibilityRole="button"
              >
                <View style={styles.reciteBigTitle}>
                  <Ionicons name="mic" size={18} color={Palette.white} />
                  <ThemedText style={styles.reciteBigText}>{t('memorization.practice.reciteBig')}</ThemedText>
                </View>
                <ThemedText style={styles.reciteBigSub}>{t('memorization.practice.reciteBigSub')}</ThemedText>
              </Pressable>
            ) : null}
            {range && AUDIO_AVAILABLE && !inRecite ? (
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
              {mode === 'shown' || inRecite ? null : (
                <ThemedText style={styles.hint}>{t('memorization.practice.tapHint')}</ThemedText>
              )}
              {list.map((verse) => {
                const shown = mode === 'shown' || open.includes(verse.verse_number);
                const current = nowAyah === verse.verse_number;
                // Followed word by word while it is recited, when its timings are known.
                const heard = sound.now === null ? voice.heard[verse.verse_number] : undefined;
                const voiced = inRecite || !!heard?.length;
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
                      disabled={mode === 'shown' || inRecite}
                      accessibilityRole={mode === 'shown' || inRecite ? 'text' : 'button'}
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
                          peeked={peeks.filter((item) => item.ayah === verse.verse_number).map((item) => item.word)}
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
                    {range && AUDIO_AVAILABLE && !inRecite ? (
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

            {inRecite ? (
              <View style={[styles.bar, { paddingBottom: insets.bottom + Spacing.md }]}>
                <ThemedText style={[styles.barText, voice.elsewhere ? styles.barWarn : null]}>
                  {!reciting
                    ? voice.progress === null || voice.progress >= 1
                      ? t('memorization.practice.voicePreparing')
                      : t('memorization.practice.voiceDownloading', { percent: Math.round(voice.progress * 100) })
                    : voice.elsewhere
                      ? t('memorization.practice.voiceElsewhere')
                      : voice.at
                        ? t('memorization.practice.voiceStatus', { ayah: voice.at.ayah, mistakes })
                        : t('memorization.practice.voiceReady')}
                </ThemedText>
                <View style={styles.barRow}>
                  <View style={styles.barSide}>
                    <Pressable
                      style={[styles.barButton, !reciting && styles.off]}
                      onPress={peek}
                      disabled={!reciting}
                      accessibilityRole="button"
                    >
                      <Ionicons name="eye-outline" size={16} color={Palette.base300} />
                      <ThemedText style={styles.chipText}>{t('memorization.practice.peek')}</ThemedText>
                    </Pressable>
                  </View>
                  <Pressable
                    style={[
                      styles.barStop,
                      // The ring widens with the voice, so it is plain that the phone hears.
                      { borderWidth: reciting ? Math.max(2, Math.min(10, ((voice.level ?? -60) + 60) / 5)) : 2 },
                    ]}
                    onPress={stopReciting}
                    accessibilityRole="button"
                    accessibilityLabel={t('memorization.practice.stop')}
                  >
                    <Ionicons name={reciting ? 'stop' : 'hourglass-outline'} size={24} color={Palette.white} />
                  </Pressable>
                  <View style={[styles.barSide, styles.barSideEnd]}>
                    <Pressable
                      style={[styles.barButton, !reciting && styles.off]}
                      onPress={reciteAfresh}
                      disabled={!reciting}
                      accessibilityRole="button"
                    >
                      <Ionicons name="refresh" size={16} color={Palette.base300} />
                      <ThemedText style={styles.chipText}>{t('memorization.practice.restart')}</ThemedText>
                    </Pressable>
                  </View>
                </View>
              </View>
            ) : mode === 'shown' ? null : (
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
  gone: { display: 'none' },
  marked: { color: Palette.danger, backgroundColor: 'rgba(239,68,68,0.14)', borderRadius: BorderRadius.sm },
  markedText: { color: Palette.danger },
  peeked: { color: Palette.primaryShade4 },
  reciteBig: {
    marginHorizontal: Spacing.lg,
    marginBottom: Spacing.sm,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.md,
    borderRadius: BorderRadius.lg,
    backgroundColor: Palette.primaryShade3,
    alignItems: 'center',
    gap: 2,
  },
  reciteBigTitle: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs },
  reciteBigText: { fontFamily: Fonts.medium, fontSize: FontSizes.md, color: Palette.white },
  reciteBigSub: { fontFamily: Fonts.regular, fontSize: FontSizes.xs, color: Palette.white, textAlign: 'center' },
  bar: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    gap: Spacing.sm,
    backgroundColor: Palette.primaryShade1,
    borderTopLeftRadius: BorderRadius.lg,
    borderTopRightRadius: BorderRadius.lg,
  },
  barText: { fontFamily: Fonts.regular, fontSize: FontSizes.sm, color: Palette.base300, textAlign: 'center' },
  barWarn: { color: Palette.accent },
  barRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  barSide: { flex: 1, alignItems: 'flex-start' },
  barSideEnd: { alignItems: 'flex-end' },
  barButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    borderRadius: BorderRadius.full,
    backgroundColor: Palette.background,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
  },
  barStop: {
    width: 68,
    height: 68,
    borderRadius: 34,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Palette.primaryShade3,
    borderColor: 'rgba(63,163,158,0.35)',
  },
  summary: { borderRadius: BorderRadius.lg, backgroundColor: Palette.primaryShade1, padding: Spacing.md, gap: Spacing.xs },
  summaryTitle: { fontFamily: Fonts.medium, fontSize: FontSizes.lg, color: Palette.white },
  summaryText: { fontFamily: Fonts.regular, fontSize: FontSizes.sm, color: Palette.base400 },
  stats: { flexDirection: 'row', gap: Spacing.sm, marginTop: Spacing.sm },
  stat: {
    flex: 1,
    alignItems: 'center',
    borderRadius: BorderRadius.md,
    backgroundColor: Palette.background,
    paddingVertical: Spacing.sm,
  },
  statValue: { fontFamily: Fonts.medium, fontSize: FontSizes.lg, color: Palette.white },
  statLabel: { fontFamily: Fonts.regular, fontSize: FontSizes.xs, color: Palette.base400 },
  missed: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
    borderRadius: BorderRadius.lg,
    backgroundColor: Palette.primaryShade1,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
  },
  missedText: { flex: 1 },
  missedTitle: { fontFamily: Fonts.medium, fontSize: FontSizes.sm, color: Palette.white },
  missedWord: {
    flexShrink: 1,
    maxWidth: '60%',
    fontFamily: 'AmiriQuran',
    fontSize: 22,
    lineHeight: 44,
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  plain: { alignItems: 'center', paddingVertical: Spacing.sm },
  plainText: { fontFamily: Fonts.medium, fontSize: FontSizes.sm, color: Palette.base400 },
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
