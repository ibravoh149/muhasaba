import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Animated,
  AppState,
  Easing,
  I18nManager,
  Pressable,
  type ScrollViewInstance,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { File, Paths } from 'expo-file-system';
import * as Notifications from 'expo-notifications';
import { Stack, useLocalSearchParams } from 'expo-router';

import { Ionicons } from '@expo/vector-icons';

import { BottomSheet } from '@/components/bottom-sheet';
import { reciterNameKey, ReciterSheet } from '@/components/memorization/reciter-sheet';
import { HintedScrollView } from '@/components/more-below';
import { SelectOption } from '@/components/select-option';
import { ThemedButton } from '@/components/themed-button';
import { ThemedText } from '@/components/themed-text';
import { BorderRadius, Fonts, FontSizes, Palette, Spacing } from '@/constants/theme';
import { useLogActivity } from '@/hooks/use-activity-log';
import { AUDIO_AVAILABLE, type Repeat, REPEATS, useAyahAudio } from '@/hooks/use-ayah-audio';
import { useDailySummary } from '@/hooks/use-daily-summary';
import { useUserDeedConfigs } from '@/hooks/use-deed-configs';
import { useRangeTimings, useRangeVerses } from '@/hooks/use-memorization';
import { useRecitation, VOICE_AVAILABLE, type VoiceMark } from '@/hooks/use-recitation';
import { useReciter } from '@/hooks/use-reciter';
import { TEACH_PASSES, useTeachPasses } from '@/hooks/use-teach-passes';
import { warnFeedback } from '@/lib/device-extras';
import { alertLogNotSaved } from '@/lib/log-error';
import { isRangeSaved, removeOldSaves, removeRangeAudio, saveRangeAudio } from '@/lib/memorize-offline';
import { saveSurahForOffline, saveTimingsForOffline, toArabicNumerals } from '@/lib/quran-api';
import { asRanges, type AyahRange, ayahsIn, rangeText, surahName } from '@/lib/surahs';
import { dateKeyOf } from '@/lib/visiting';

// How much of each ayah is on show before it is tapped.
const MODES = ['shown', 'firstWord', 'hidden'] as const;
type Mode = (typeof MODES)[number];

// A mark that stands alone, such as the one that opens a quarter of a hizb, is not a word.
const AWAY_NOTICE = 'memorize-practice-away';
const LINE = 58;
// Where the list scrolls to for an ayah's card. The first ayah goes back to the very top, so
// the hint above it is not left half in view.
const startOf = (top: number) => (top < LINE ? 0 : top - Spacing.sm);
// How many times an ayah is recited without a slip before the next one is taught.
// More passes than this do not fit as circles in a row: they show as one count.
const PASS_CIRCLES = 5;
// How far under the loudest of a turn, in decibels, the microphone counts as quiet.
const QUIET_BELOW = 18;
// Under this level, in decibels, there is no voice at all, however quiet the whole turn was.
const QUIET_FLOOR = -50;
/** Being taught: one ayah at a time is heard, then said from memory, then joined to the ones before it. */
type Teach = {
  /** The place in the range of the ayah being taught. */
  index: number;
  /** The ayahs up to this one are being said together. */
  joining: boolean;
  clean: number;
  phase: 'hear' | 'say';
  /** The ayahs being played in the `hear` phase. */
  hearing: number[];
  /** They are played again because of a slip. */
  again: boolean;
  /** The listening is being started after a recording, not straight after a clean pass. */
  fresh: boolean;
  /** A moment's notice that a new ayah comes, before it is played. */
  intro: boolean;
  /** The pass before was said with a peek, so it did not count. */
  helped: boolean;
  /** A long ayah is first taught in parts: the part being said, alone or joined to the ones before it. */
  span: Span | null;
  done: boolean;
};
/** Words of an ayah by their places in it, from 0: `part` of `of` parts, from 0. */
type Span = { from: number; to: number; part: number; of: number; joined: boolean };
// An ayah of more words than this is taught in parts of a few words, cut at the pause marks where it can be.
const LONG_AYAH = 12;
const PART_MIN = 4;
const PART_MAX = 8;
const isWord = (token: string) => /[\u0621-\u064a]/.test(token);
const firstWord = (text: string) => text.trim().split(/\s+/).find(isWord) ?? '';
// Short words that lead into the next one: a part never ends on one of them.
const LEADING = new Set(
  'من ما في لا عن الي علي ان ثم او بل قد لم لن هل كل فما وما ومن الا اذا لما حتي مع يا ولا فلا وان بما لمن وفي ومما مما فان انما ولم فلما ولكن الذي التي الذين'.split(' '),
);
const leads = (token: string) =>
  LEADING.has(
    token
      .replace(/[\u0622\u0623\u0625\u0671]/g, '\u0627')
      .replace(/\u0649/g, '\u064a')
      .replace(/[^\u0621-\u064a]/g, ''),
  );
/** The parts a long ayah is taught in, as the places of each one's first and last word. None for a short ayah. */
function partsOf(text: string): { from: number; to: number }[] {
  const tokens = text.trim().split(/\s+/);
  const words = tokens.filter(isWord);
  if (words.length <= LONG_AYAH) return [];
  // The stretches between pause marks, as how many words each has.
  const runs: number[] = [];
  let run = 0;
  for (const token of tokens) {
    if (isWord(token)) {
      run += 1;
    } else if (run > 0) {
      runs.push(run);
      run = 0;
    }
  }
  if (run > 0) runs.push(run);
  // A stretch too short to be a part joins the shorter of its neighbours.
  for (let at = runs.findIndex((size) => size < PART_MIN); at >= 0 && runs.length > 1; at = runs.findIndex((size) => size < PART_MIN)) {
    const into = at === 0 ? 1 : at === runs.length - 1 || runs[at - 1] <= runs[at + 1] ? at - 1 : at + 1;
    runs[Math.min(at, into)] = runs[at] + runs[into];
    runs.splice(Math.max(at, into), 1);
  }
  const parts: { from: number; to: number }[] = [];
  let from = 0;
  for (const size of runs) {
    // A stretch too long for one part is cut into even ones.
    const pieces = size > PART_MAX ? Math.ceil(size / (PART_MAX - 1)) : 1;
    let start = from;
    for (let piece = 1; piece <= pieces; piece++) {
      let end = piece === pieces ? from + size - 1 : from + Math.round((size * piece) / pieces) - 1;
      for (let back = 0; back < 2 && piece < pieces && leads(words[end]) && end - start >= PART_MIN; back++) end -= 1;
      parts.push({ from: start, to: end });
      start = end + 1;
    }
    from += size;
  }
  return parts.length > 1 ? parts : [];
}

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
  only,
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
  /** Only these words show, by their places in the ayah: the part being taught. */
  only?: { from: number; to: number };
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
            only
              ? Math.max(places[index], 0) >= only.from && places[index] <= only.to
              : Math.max(places[index], 0) < shown ||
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

/** A clean pass: its number appears in the middle of the screen, then drops into the counter below. */
function PassBurst({
  label,
  drop,
  aside,
  onDone,
}: Readonly<{ label: string | null; drop: number; aside: number; onDone: () => void }>) {
  const [at] = useState(() => new Animated.Value(0));
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });
  useEffect(() => {
    Animated.sequence([
      Animated.spring(at, { toValue: 1, friction: 5, tension: 120, useNativeDriver: true }),
      Animated.delay(350),
      Animated.timing(at, { toValue: 2, duration: 380, easing: Easing.in(Easing.quad), useNativeDriver: true }),
    ]).start(() => done.current());
  }, [at]);
  return (
    <View style={styles.burstLayer} pointerEvents="none">
      <Animated.View
        style={[
          styles.burst,
          {
            opacity: at.interpolate({ inputRange: [0, 0.4, 1.7, 2], outputRange: [0, 1, 1, 0] }),
            transform: [
              { translateY: at.interpolate({ inputRange: [0, 1, 2], outputRange: [0, 0, drop] }) },
              { translateX: at.interpolate({ inputRange: [0, 1, 2], outputRange: [0, 0, aside] }) },
              { scale: at.interpolate({ inputRange: [0, 1, 2], outputRange: [0.4, 1, 0.3] }) },
            ],
          },
        ]}
      >
        {label === null ? (
          <Ionicons name="checkmark" size={52} color={Palette.white} />
        ) : (
          <ThemedText style={styles.burstText}>{label}</ThemedText>
        )}
      </Animated.View>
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
  const { height } = useWindowDimensions();
  const whole = !!range && range.from === 1 && range.to === ayahsIn(range.surah);
  const title = !range
    ? t('memorization.practice.title')
    : whole
      ? surahName(range.surah, i18n.language)
      : rangeText(range, i18n.language);
  const verses = useRangeVerses(range);
  const [reciter, setReciter] = useReciter();
  const [passes, setPasses] = useTeachPasses();
  const [choosingReciter, setChoosingReciter] = useState(false);
  const [choosingOptions, setChoosingOptions] = useState(false);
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
  const [teach, setTeach] = useState<Teach | null>(null);
  // While an ayah is taught the listener is told to expect only what is being said, so words that
  // also open a neighbouring ayah are not placed there.
  const taughtAyah = teach && !teach.done ? verses.data?.[teach.index]?.verse_number : undefined;
  const voice = useRecitation(
    range && taughtAyah !== undefined
      ? { surah: range.surah, from: teach?.joining ? range.from : taughtAyah, to: taughtAyah }
      : range,
    taughtAyah !== undefined,
  );
  const reciting = voice.status === 'listening';
  // Reciting has the screen to itself, from the tap until it is stopped.
  const inRecite = reciting || voice.status === 'getting';
  // Words shown on request while reciting: the ayah and the word's place among our words of it.
  const [peeks, setPeeks] = useState<{ ayah: number; word: number }[]>([]);
  const [took, setTook] = useState({ from: 0, to: 0 });
  const [summing, setSumming] = useState(false);
  // Each start and stop of the teaching gets a number, so a recording fetched for an earlier one is not played.
  const teachRun = useRef(0);
  // The recording of the ayah being taught has begun: its end is then the reciter's turn.
  const teachPlayed = useRef(false);
  // Development builds only: the reciter's turns are taken from WAV files in Documents instead of the microphone.
  const teachFiles = useRef(false);
  // The clean pass being celebrated: `shown` is the count the counter shows until it has landed.
  const [burst, setBurst] = useState<{ id: number; label: string | null; shown: number; aside: number } | null>(
    null,
  );
  /** Celebrates a clean pass. `circle` is the counter's circle it drops into, from 0, when there is one. */
  function celebrate(label: string | null, shown: number, circle: number | null) {
    // One that has only just begun is left to finish.
    if (burst && Date.now() - burst.id < 1200) return;
    const step = circle === null || passes > PASS_CIRCLES ? 0 : (circle - (passes - 1) / 2) * (40 + Spacing.sm);
    setBurst({ id: Date.now(), label, shown, aside: I18nManager.isRTL ? -step : step });
  }
  // The file for the turn about to begin: it is started once the listener knows which ayahs to expect.
  const teachFile = useRef<string | null>(null);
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
      if (teach && !teach.done) {
        teachRun.current++;
        sound.stop();
        setTeach(null);
        return;
      }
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
      if (teach && !teachTargets.includes(ayah)) continue;
      if (from && ayah < from.ayah) continue;
      const count = wordsOf(ayah).length;
      for (let word = from && ayah === from.ayah ? from.word : 0; word < count; word++) {
        if (teach?.span && (word < teach.span.from || word > teach.span.to)) continue;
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
  const rowsOf = (items: { ayah: number; word: number }[], kind: 'peeked' | VoiceMark['kind']) =>
    list.flatMap((verse) => {
      const words = wordsOf(verse.verse_number);
      const places = [...new Set(items.filter((item) => item.ayah === verse.verse_number).map((item) => item.word))];
      if (places.length === 0) return [];
      const text = places
        .sort((a, b) => a - b)
        .map((place, index, all) => `${index > 0 && place > all[index - 1] + 1 ? '… ' : ''}${words[place] ?? ''}`)
        .join(' ');
      return [{ ayah: verse.verse_number, text, kind }];
    });
  const missed = (['wrong', 'skipped', 'added', 'jumped'] as const).flatMap((kind) =>
    rowsOf(
      voice.marks
        .filter((mark) => mark.kind === kind)
        .map((mark) => ({ ayah: mark.ayah, word: placeIn(mark.ayah, wordsOf(mark.ayah).length, mark.word) })),
      kind,
    ),
  );
  const shownOnRequest = rowsOf(peeks, 'peeked');

  // What was recited can be added to today's memorization log as revision, with what is there already.
  const goal = useUserDeedConfigs().data?.find(
    (config) => config.category_id.key === 'memorization' && config.isConfigured && !config.paused_at,
  );
  const todayKey = dateKeyOf(new Date());
  const today = useDailySummary(goal ? todayKey : null);
  const { mutate: logActivity, isPending: counting } = useLogActivity();
  const logged = today.data?.categories.find((item) => item.category.id === goal?.category_id.id)?.value as
    | { new?: unknown; revised?: unknown }
    | null
    | undefined;
  const newToday = asRanges(logged?.new);
  const revisedToday = asRanges(logged?.revised);
  const counted =
    !!range &&
    [...newToday, ...revisedToday].some(
      (item) => item.surah === range.surah && item.from <= range.from && item.to >= range.to,
    );
  function countRevision() {
    if (!goal || !range) return;
    logActivity(
      {
        category_id: goal.category_id.id,
        user_deed_config_id: goal.id,
        date: todayKey,
        value: { new: newToday, revised: asRanges([...revisedToday, range]) },
      },
      { onError: alertLogNotSaved },
    );
  }

  function removeVoice() {
    Alert.alert(t('memorization.practice.voiceRemoveTitle'), t('memorization.practice.voiceRemoveBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('memorization.practice.remove'), style: 'destructive', onPress: voice.remove },
    ]);
  }

  const teaching = teach !== null && !teach.done;
  const teachTargets = !teach
    ? []
    : (teach.joining ? list.slice(0, teach.index + 1) : list.slice(teach.index, teach.index + 1)).map(
        (verse) => verse.verse_number,
      );
  const judging = teaching && teach.phase === 'say' && reciting;
  // A slip is a word marked in the ayahs being said, or going on to another ayah before they are all said.
  const strayed = judging && (voice.elsewhere || (!!voice.at && !teachTargets.includes(voice.at.ayah)));
  const slipAt = !judging
    ? null
    : (voice.marks.find((mark) => mark.sure && mark.kind !== 'added' && teachTargets.includes(mark.ayah))?.ayah ??
      (strayed ? teachTargets[0] : null));
  // For each ayah being said: how many of its words count as heard, whether its last one is, and how many there are.
  const saidOf = (ayah: number) => {
    const theirs = voice.wordsIn(ayah);
    const said = new Set(voice.heard[ayah]);
    if (!teach?.span || theirs <= 0) return { heard: said.size, ended: true, of: theirs };
    // The part's words by the listener's own count of the ayah's words.
    const ours = wordsOf(ayah).length;
    const from = Math.round((teach.span.from * theirs) / ours);
    const to = Math.min(theirs - 1, Math.round(((teach.span.to + 1) * theirs) / ours) - 1);
    // Where a phrase comes twice in an ayah the listener may hear the part's words at the other place:
    // they count, as long as the part's own last word is reached.
    return { heard: said.size, ended: said.has(to), of: to - from + 1 };
  };
  const cleanNow =
    judging &&
    slipAt === null &&
    teachTargets.every((ayah) => {
      const { heard, ended, of } = saidOf(ayah);
      return of > 0 && ended && heard >= of;
    });
  const progress = judging ? teachTargets.reduce((sum, ayah) => sum + saidOf(ayah).heard, 0) : 0;

  async function teachHear(state: Teach) {
    if (!range) return;
    const run = ++teachRun.current;
    const signal = leaving.current;
    teachPlayed.current = false;
    voice.stop();
    sound.stop();
    setTeach(state);
    setSaveFailed(false);
    try {
      if (state.intro) {
        await new Promise((resolve) => setTimeout(resolve, 2600));
        if (signal.cancelled || run !== teachRun.current) return;
        setTeach({ ...state, intro: false });
      }
      for (const ayah of state.hearing) {
        await saveRangeAudio(reciter, { surah: range.surah, from: ayah, to: ayah }, () => {}, signal);
      }
      if (signal.cancelled || run !== teachRun.current) return;
      teachPlayed.current = true;
      const words = state.span ? timings.data?.[state.hearing[0]] : undefined;
      const { from, to } = state.span ?? { from: 0, to: 0 };
      // A timing may cover a few words: the one that holds the part's first word and the one that holds its last.
      const first = words?.findLast(([word]) => word <= from) ?? words?.[0];
      const last = words?.findLast(([word]) => word <= to);
      if (first && last && last[2] > first[1]) {
        sound.playStretch(reciter, range.surah, state.hearing[0], first[1], last[2]);
      } else {
        sound.play(reciter, range.surah, state.hearing, 1, false);
      }
    } catch {
      if (signal.cancelled || run !== teachRun.current) return;
      setSaveFailed(true);
      setTeach(null);
    }
  }

  function teachAyah(index: number, intro = false) {
    const verse = list[index];
    if (!verse) return;
    setOpen([]);
    setPeeks([]);
    setSumming(false);
    const parts = partsOf(verse.text_uthmani);
    teachHear({
      index,
      joining: false,
      clean: 0,
      phase: 'hear',
      hearing: [verse.verse_number],
      again: false,
      fresh: true,
      intro,
      helped: false,
      span: parts.length ? { ...parts[0], part: 0, of: parts.length, joined: false } : null,
      done: false,
    });
  }

  function teachListen(state: Teach, again: boolean, helped = false) {
    const next = { ...state, fresh: !again, helped };
    setPeeks([]);
    setTeach(next);
    if (teachFiles.current) {
      const ayah = list[next.index]?.verse_number;
      const name = next.span
        ? `teach-${ayah}-${next.span.joined ? 'upto' : 'part'}-${next.span.part + 1}.wav`
        : next.joining
          ? `teach-join-${ayah}.wav`
          : `teach-${ayah}.wav`;
      teachFile.current = new File(Paths.document, name).uri;
    } else if (again) {
      voice.restart();
    } else {
      voice.start();
    }
  }

  function stopTeaching() {
    teachRun.current++;
    voice.stop();
    sound.stop();
    voice.clear();
    setBurst(null);
    setTeach(null);
  }

  const teachStep = useRef((_event: 'played' | 'slip' | 'clean' | 'lost') => {});
  useEffect(() => {
    teachStep.current = (event) => {
      if (!teach || teach.done) return;
      if (event === 'lost') {
        teachRun.current++;
        sound.stop();
        setTeach(null);
      } else if (event === 'played') {
        if (teach.phase !== 'hear' || !teachPlayed.current) return;
        teachPlayed.current = false;
        teachListen({ ...teach, phase: 'say', again: false }, false);
      } else if (event === 'slip') {
        if (slipAt !== null) {
          warnFeedback();
          teachHear({ ...teach, phase: 'hear', hearing: strayed ? teachTargets : [slipAt], again: true, intro: false });
        }
      } else if (peeks.length > 0) {
        teachListen(teach, true, true);
      } else if (teach.span) {
        const { span } = teach;
        const parts = partsOf(list[teach.index]?.text_uthmani ?? '');
        celebrate(null, teach.clean, null);
        if (span.part > 0 && !span.joined && span.part < span.of - 1) {
          teachHear({ ...teach, span: { ...span, from: 0, joined: true }, phase: 'hear', again: false, intro: false });
        } else if (span.part >= span.of - 1 || !parts[span.part + 1]) {
          teachHear({ ...teach, span: null, phase: 'hear', again: false, intro: false, clean: 0 });
        } else {
          teachHear({
            ...teach,
            span: { ...parts[span.part + 1], part: span.part + 1, of: span.of, joined: false },
            phase: 'hear',
            again: false,
            intro: false,
          });
        }
      } else if (teach.joining || (teach.clean + 1 >= passes && teach.index === 0)) {
        celebrate(null, teach.clean, teach.joining ? null : teach.clean);
        if (teach.index >= list.length - 1) {
          teachRun.current++;
          voice.stop();
          setTeach({ ...teach, done: true });
        } else {
          teachAyah(teach.index + 1, true);
        }
      } else if (teach.clean + 1 >= passes) {
        celebrate(null, teach.clean, teach.clean);
        teachListen({ ...teach, joining: true, clean: 0 }, true);
      } else {
        celebrate(String(teach.clean + 1), teach.clean, teach.clean);
        teachListen({ ...teach, clean: teach.clean + 1 }, true);
      }
    };
  });
  const { startFile } = voice;
  useEffect(() => {
    if (!teachFile.current) return;
    startFile(teachFile.current);
    teachFile.current = null;
  });
  const wasPlaying = useRef(false);
  useEffect(() => {
    if (wasPlaying.current && !playing) teachStep.current('played');
    wasPlaying.current = playing;
  }, [playing]);
  useEffect(() => {
    if (slipAt !== null) teachStep.current('slip');
  }, [slipAt]);
  // The listener reaches a word as it starts, so the last one may still be being said: a pass waits
  // for the voice to go quiet, or a few seconds where the room is too loud to tell.
  const level = voice.level;
  const [peak, setPeak] = useState<{ turn: Teach | null; level: number }>({ turn: null, level: 0 });
  if (judging && level !== null && (peak.turn !== teach || level > peak.level)) setPeak({ turn: teach, level });
  const voiced =
    cleanNow && level !== null && level > QUIET_FLOOR && peak.turn === teach && level > peak.level - QUIET_BELOW;
  const [settled, setSettled] = useState<Teach | null>(null);
  useEffect(() => {
    if (!cleanNow || voiced) return;
    const waited = setTimeout(() => setSettled(teach), 700);
    return () => clearTimeout(waited);
  }, [cleanNow, voiced, teach]);
  useEffect(() => {
    if (!cleanNow) return;
    const waited = setTimeout(() => setSettled(teach), 4000);
    return () => clearTimeout(waited);
  }, [cleanNow, teach]);
  const passed = cleanNow && settled === teach;
  useEffect(() => {
    if (passed) teachStep.current('clean');
  }, [passed]);
  const voiceLost = voice.status === 'denied' || voice.status === 'failed';
  useEffect(() => {
    if (voiceLost) teachStep.current('lost');
  }, [voiceLost]);

  // The listening has been off for a while in the middle of a turn, not just between two of them.
  const [idleIn, setIdleIn] = useState<Teach | null>(null);
  const idle = teaching && teach.phase === 'say' && voice.status === 'off';
  useEffect(() => {
    if (!idle) return;
    const waited = setTimeout(() => setIdleIn(teach), 1500);
    return () => clearTimeout(waited);
  }, [idle, teach]);

  // Listening for a while in a turn without hearing one more of its words.
  const [stuckAt, setStuckAt] = useState<{ turn: Teach | null; progress: number }>({ turn: null, progress: 0 });
  const waiting = judging && !cleanNow;
  useEffect(() => {
    if (!waiting) return;
    const waited = setTimeout(() => setStuckAt({ turn: teach, progress }), 9000);
    return () => clearTimeout(waited);
  }, [waiting, progress, teach]);
  const unheard = waiting && stuckAt.turn === teach && stuckAt.progress === progress;
  const countable = judging && stuckAt.turn === teach;

  function countRow(earned: boolean) {
    if (!goal || !today.isSuccess || !(counted || earned)) return null;
    return counted ? (
      <View style={styles.counted}>
        <Ionicons name="checkmark-circle" size={16} color={Palette.primaryShade3} />
        <ThemedText style={styles.statLabel}>{t('memorization.practice.countedRevision')}</ThemedText>
      </View>
    ) : (
      <ThemedButton
        label={t('memorization.practice.countRevision')}
        onPress={countRevision}
        disabled={counting}
        variant="secondary"
      />
    );
  }

  function choose(nextMode: Mode) {
    setMode(nextMode);
    setOpen([]);
  }

  return (
    <>
      <Stack.Screen options={{ title }} />
      <View style={styles.root}>
        <View style={[styles.modes, inRecite || summing || teach ? styles.gone : null]}>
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
        ) : teach?.done ? (
          <View style={styles.list}>
            <View style={styles.summary}>
              <ThemedText style={styles.summaryTitle}>{t('memorization.practice.teachDoneTitle')}</ThemedText>
              <ThemedText style={styles.summaryText}>{t(list.length > 1 ? 'memorization.practice.teachDoneText' : 'memorization.practice.teachDoneOne')}</ThemedText>
            </View>
            {countRow(true)}
            <ThemedButton label={t('memorization.practice.summaryDone')} onPress={stopTeaching} />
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
                    {t(`memorization.practice.row_${item.kind}`, {
                      ayah: item.ayah,
                    })}
                  </ThemedText>
                  {AUDIO_AVAILABLE ? (
                    <ThemedText style={styles.statLabel}>
                      {t(sound.now === item.ayah ? 'memorization.practice.hearing' : 'memorization.practice.tapToHear')}
                    </ThemedText>
                  ) : null}
                </View>
                <ThemedText style={[styles.missedWord, item.kind === 'peeked' ? styles.peeked : styles.markedText]}>
                  {item.text}
                </ThemedText>
              </Pressable>
            ))}
            {countRow(recited >= total * 0.8)}
            <ThemedButton label={t('memorization.practice.reciteAgain')} onPress={recite} />
            <Pressable style={styles.plain} onPress={endSummary} accessibilityRole="button">
              <ThemedText style={styles.plainText}>{t('memorization.practice.summaryDone')}</ThemedText>
            </Pressable>
          </HintedScrollView>
        ) : (
          <>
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
              contentContainerStyle={[styles.list, mode === 'shown' || inRecite || teaching ? null : styles.listUnderPill]}
              showsVerticalScrollIndicator={false}
            >
              {mode === 'shown' || inRecite || teaching ? null : (
                <ThemedText style={styles.hint}>{t('memorization.practice.tapHint')}</ThemedText>
              )}
              {list.map((verse) => {
                const shown = teaching
                  ? teach.phase === 'hear' && teach.hearing.includes(verse.verse_number)
                  : mode === 'shown' || open.includes(verse.verse_number);
                const current =
                  teaching && teach.phase === 'say'
                    ? (voice.at && teachTargets.includes(voice.at.ayah) ? voice.at.ayah : teachTargets[0]) ===
                      verse.verse_number
                    : nowAyah === verse.verse_number;
                // Followed word by word while it is recited, when its timings are known.
                const heard = sound.now === null ? voice.heard[verse.verse_number] : undefined;
                const taught = teaching && teachTargets.includes(verse.verse_number);
                const voiced = teaching ? teach.phase === 'say' && taught : inRecite || !!heard?.length;
                const followed = voiced || (current && !!timings.data?.[verse.verse_number]?.length);
                const ours = verse.text_uthmani.trim().split(/\s+/).filter(isWord).length;
                const place = (word: number) => placeIn(verse.verse_number, ours, word);
                return (
                  <View
                    key={verse.verse_number}
                    style={[
                      styles.ayah,
                      (teaching ? taught : shown || followed) ? null : styles.ayahHidden,
                      current ? styles.ayahPlaying : null,
                    ]}
                    onLayout={(event) => placeCard(verse.verse_number, event.nativeEvent.layout.y)}
                  >
                    <Pressable
                      onPress={() => toggle(verse.verse_number)}
                      disabled={mode === 'shown' || inRecite || teaching}
                      accessibilityRole={mode === 'shown' || inRecite || teaching ? 'text' : 'button'}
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
                          shown={shown ? Infinity : mode === 'firstWord' && !teaching ? 1 : 0}
                          seen={voiced ? heard?.map(place) : undefined}
                          peeked={peeks.filter((item) => item.ayah === verse.verse_number).map((item) => item.word)}
                          only={shown && teaching && teach.span ? teach.span : undefined}
                          marked={
                            voiced || teaching
                              ? voice.marks
                                  .filter((mark) => mark.ayah === verse.verse_number)
                                  .map((mark) => place(mark.word))
                              : undefined
                          }
                          onLine={(line) => followLine(verse.verse_number, line)}
                        />
                      ) : (
                        <ThemedText style={styles.arabic}>
                          {shown ? verse.text_uthmani : mode === 'firstWord' && !teaching ? `${firstWord(verse.text_uthmani)} …` : '…'}
                          {`  ﴿${toArabicNumerals(verse.verse_number)}﴾`}
                        </ThemedText>
                      )}
                    </Pressable>
                    {range && AUDIO_AVAILABLE && !inRecite && !teaching ? (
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

            {teaching ? (
              // Each bar has its own key: a button still held when the bars swap must not become the new bar's button.
              <View key="teach" style={[styles.bar, { paddingBottom: insets.bottom + Spacing.md }]}>
                {teach.joining || teach.span ? null : (
                  <View
                    style={styles.passes}
                    accessibilityLabel={t('memorization.practice.teachPasses', { done: teach.clean, of: passes })}
                  >
                    {passes > PASS_CIRCLES ? (
                      <View style={[styles.pass, styles.passCount]}>
                        <ThemedText style={styles.passCountText}>
                          {`${burst ? Math.min(burst.shown, teach.clean) : teach.clean} / ${passes}`}
                        </ThemedText>
                      </View>
                    ) : (
                      Array.from({ length: passes }, (_, pass) => {
                        const passed = pass < (burst ? Math.min(burst.shown, teach.clean) : teach.clean);
                        return (
                          <View key={pass} style={[styles.pass, passed && styles.passOn]}>
                            {passed ? (
                              <Ionicons name="checkmark" size={20} color={Palette.white} />
                            ) : (
                              <ThemedText style={styles.passText}>{pass + 1}</ThemedText>
                            )}
                          </View>
                        );
                      })
                    )}
                  </View>
                )}
                <ThemedText style={[styles.barText, reciting && voice.elsewhere ? styles.barWarn : null]}>
                  {teach.phase === 'hear'
                    ? t(
                        teach.intro
                          ? 'memorization.practice.teachNext'
                          : teach.span
                            ? teach.again
                              ? teach.span.joined
                                ? 'memorization.practice.teachAgainParts'
                                : 'memorization.practice.teachAgainPart'
                              : teach.span.joined
                                ? 'memorization.practice.teachHearParts'
                                : 'memorization.practice.teachHearPart'
                            : teach.again
                              ? 'memorization.practice.teachAgain'
                              : 'memorization.practice.teachHear',
                        { ayah: teach.hearing.join(', '), part: (teach.span?.part ?? 0) + 1, of: teach.span?.of },
                      )
                    : voice.status === 'off' && idleIn === teach
                      ? t('memorization.practice.teachPaused')
                      : !reciting && voice.progress !== null && voice.progress < 1
                        ? t('memorization.practice.voiceDownloading', { percent: Math.round(voice.progress * 100) })
                        : !reciting && teach.fresh
                          ? t('memorization.practice.voicePreparing')
                          : reciting && voice.elsewhere
                            ? t('memorization.practice.voiceElsewhere')
                            : unheard
                              ? t('memorization.practice.teachUnheard')
                              : teach.helped && !voice.at
                                ? t('memorization.practice.teachPeeked')
                                : teach.span
                                  ? t(
                                      teach.span.joined
                                        ? 'memorization.practice.teachJoinParts'
                                        : 'memorization.practice.teachSayPart',
                                      { part: teach.span.part + 1, of: teach.span.of },
                                    )
                                  : teach.joining
                                ? t('memorization.practice.teachJoin', {
                                    from: teachTargets[0],
                                    to: teachTargets[teachTargets.length - 1],
                                  })
                                : t('memorization.practice.teachSay', { ayah: teachTargets[0] })}
                </ThemedText>
                {judging ? (
                  <Pressable style={styles.plain} onPress={peek} hitSlop={8} accessibilityRole="button">
                    <View style={styles.peekRow}>
                      <Ionicons name="eye-outline" size={16} color={Palette.primaryShade4} />
                      <ThemedText style={styles.selfPass}>{t('memorization.practice.teachPeek')}</ThemedText>
                    </View>
                  </Pressable>
                ) : null}
                {countable ? (
                  <Pressable
                    style={styles.plain}
                    onPress={() => teachStep.current('clean')}
                    hitSlop={8}
                    accessibilityRole="button"
                  >
                    <ThemedText style={styles.selfPass}>{t('memorization.practice.teachSelfPass')}</ThemedText>
                  </Pressable>
                ) : null}
                <View style={styles.barRow}>
                  <View style={styles.barSide}>
                    <Pressable
                      style={styles.barButton}
                      onPress={() => teachHear({ ...teach, phase: 'hear', hearing: teachTargets, again: false, intro: false })}
                      accessibilityRole="button"
                    >
                      <Ionicons name="play" size={16} color={Palette.base300} />
                      <ThemedText style={styles.chipText}>{t('memorization.practice.teachHearAgain')}</ThemedText>
                    </Pressable>
                  </View>
                  <Pressable
                    style={[
                      styles.barStop,
                      { borderWidth: reciting ? Math.max(2, Math.min(10, ((voice.level ?? -60) + 60) / 5)) : 2 },
                    ]}
                    onPress={stopTeaching}
                    accessibilityRole="button"
                    accessibilityLabel={t('memorization.practice.stop')}
                  >
                    <Ionicons name="stop" size={24} color={Palette.white} />
                  </Pressable>
                  <View style={[styles.barSide, styles.barSideEnd]}>
                    <Pressable
                      style={[styles.barButton, !teach.intro && teach.index >= list.length - 1 && styles.off]}
                      onPress={() => teachAyah(teach.intro ? teach.index : teach.index + 1)}
                      disabled={!teach.intro && teach.index >= list.length - 1}
                      accessibilityRole="button"
                    >
                      <Ionicons name="play-skip-forward" size={16} color={Palette.base300} />
                      <ThemedText style={styles.chipText}>{t('memorization.practice.teachSkip')}</ThemedText>
                    </Pressable>
                  </View>
                </View>
              </View>
            ) : inRecite ? (
              <View key="recite" style={[styles.bar, { paddingBottom: insets.bottom + Spacing.md }]}>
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
            ) : (
              <View key="dock" style={[styles.dock, { paddingBottom: insets.bottom + Spacing.sm }]}>
                {mode === 'shown' ? null : (
                  <Pressable
                    style={styles.pill}
                    onPress={() => setOpen(next ? [...open, next.verse_number] : [])}
                    accessibilityRole="button"
                  >
                    <ThemedText style={styles.pillText}>
                      {t(next ? 'memorization.practice.revealNext' : 'memorization.practice.hideAll')}
                    </ThemedText>
                  </Pressable>
                )}
                {range && AUDIO_AVAILABLE ? (
                  <View style={styles.dockInfo}>
                    <ThemedText style={styles.dockInfoText} numberOfLines={1}>
                      {[t(reciterNameKey(reciter)), `${repeat}×`, saved ? t('memorization.practice.savedShort') : null]
                        .filter(Boolean)
                        .join(' · ')}
                    </ThemedText>
                    <Pressable
                      style={[styles.dockOptions, (playing || saving !== null) && styles.off]}
                      onPress={() => setChoosingOptions(true)}
                      disabled={playing || saving !== null}
                      hitSlop={8}
                      accessibilityRole="button"
                    >
                      <ThemedText style={styles.dockInfoText}>{t('memorization.practice.options')}</ThemedText>
                      <Ionicons name="chevron-forward" size={12} color={Palette.base400} />
                    </Pressable>
                  </View>
                ) : null}
                <View style={styles.dockRow}>
                  <View style={styles.dockSide}>
                    {range && AUDIO_AVAILABLE ? (
                      <Pressable
                        style={[styles.dockItem, saving !== null && styles.off]}
                        onPress={() =>
                          listen(
                            range,
                            list.map((verse) => verse.verse_number),
                          )
                        }
                        disabled={saving !== null}
                        accessibilityRole="button"
                      >
                        <View style={styles.dockRound}>
                          <Ionicons
                            name={saving !== null ? 'cloud-download-outline' : playing ? 'stop' : 'play'}
                            size={20}
                            color={Palette.white}
                          />
                        </View>
                        <ThemedText style={styles.dockLabel}>
                          {saving !== null
                            ? t('memorization.practice.saving', { percent: Math.round(saving * 100) })
                            : t(playing ? 'memorization.practice.stop' : 'memorization.practice.listen')}
                        </ThemedText>
                      </Pressable>
                    ) : null}
                  </View>
                  {range && VOICE_AVAILABLE ? (
                    <Pressable
                      style={[styles.dockItem, (playing || saving !== null) && styles.off]}
                      onPress={recite}
                      // Development builds only: a long press listens to Documents/voice-test.wav instead of the microphone.
                      onLongPress={__DEV__ ? () => voice.startFile(new File(Paths.document, 'voice-test.wav').uri) : undefined}
                      disabled={playing || saving !== null}
                      accessibilityRole="button"
                      accessibilityLabel={t('memorization.practice.reciteBig')}
                    >
                      <View style={[styles.dockRound, styles.dockMain]}>
                        <Ionicons name="mic" size={28} color={Palette.white} />
                      </View>
                      <ThemedText style={styles.dockLabel}>{t('memorization.practice.recite')}</ThemedText>
                    </Pressable>
                  ) : null}
                  <View style={styles.dockSide}>
                    {range && AUDIO_AVAILABLE && VOICE_AVAILABLE ? (
                      <Pressable
                        style={[styles.dockItem, (playing || saving !== null) && styles.off]}
                        onPress={async () => {
                          teachFiles.current = false;
                          if (await voice.permit()) teachAyah(0);
                        }}
                        onLongPress={
                          __DEV__
                            ? () => {
                                teachFiles.current = true;
                                teachAyah(0);
                              }
                            : undefined
                        }
                        disabled={playing || saving !== null}
                        accessibilityRole="button"
                      >
                        <View style={styles.dockRound}>
                          <Ionicons name="school" size={20} color={Palette.white} />
                        </View>
                        <ThemedText style={styles.dockLabel}>{t('memorization.practice.teach')}</ThemedText>
                      </Pressable>
                    ) : null}
                  </View>
                </View>
              </View>
            )}
          </>
        )}
      </View>
      {burst ? (
        <PassBurst key={burst.id} label={burst.label} aside={burst.aside} drop={height / 2 - 170 - insets.bottom} onDone={() => setBurst(null)} />
      ) : null}
      <ReciterSheet
        visible={choosingReciter}
        reciter={reciter}
        onChoose={setReciter}
        onClose={() => {
          setChoosingReciter(false);
          setChoosingOptions(true);
        }}
      />
      <BottomSheet
        visible={choosingOptions}
        onClose={() => setChoosingOptions(false)}
        title={t('memorization.practice.optionsTitle')}
      >
        <View style={styles.options}>
          <Pressable
            style={styles.option}
            onPress={() => {
              setChoosingOptions(false);
              setChoosingReciter(true);
            }}
            accessibilityRole="button"
          >
            <ThemedText style={styles.optionLabel}>{t('memorization.practice.reciter')}</ThemedText>
            <View style={styles.optionValue}>
              <ThemedText style={styles.optionText}>{t(reciterNameKey(reciter))}</ThemedText>
              <Ionicons name="chevron-forward" size={14} color={Palette.base400} />
            </View>
          </Pressable>
          <View style={styles.option}>
            <ThemedText style={styles.optionLabel}>{t('memorization.practice.repeatEach')}</ThemedText>
            <View style={styles.optionValue}>
              {REPEATS.map((times) => (
                <Pressable
                  key={times}
                  style={[styles.chip, styles.optionChip, repeat === times && styles.chipOn]}
                  onPress={() => setRepeat(times)}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: repeat === times }}
                  accessibilityLabel={t('memorization.practice.repeat', { count: times })}
                >
                  <ThemedText style={[styles.chipText, repeat === times && styles.chipTextOn]}>{times}×</ThemedText>
                </Pressable>
              ))}
            </View>
          </View>
          <View style={styles.option}>
            <ThemedText style={styles.optionLabel}>{t('memorization.practice.teachRepeats')}</ThemedText>
            <View style={styles.optionValue}>
              {TEACH_PASSES.map((times) => (
                <Pressable
                  key={times}
                  style={[styles.chip, styles.optionChip, passes === times && styles.chipOn]}
                  onPress={() => setPasses(times)}
                  disabled={teach !== null}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: passes === times, disabled: teach !== null }}
                  accessibilityLabel={t('memorization.practice.teachRepeatsCount', { count: times })}
                >
                  <ThemedText style={[styles.chipText, passes === times && styles.chipTextOn]}>{times}×</ThemedText>
                </Pressable>
              ))}
            </View>
          </View>
          <SelectOption label={t('memorization.practice.gap')} selected={gap} onPress={() => setGap(!gap)} multiSelect />
          {range ? (
            <Pressable
              style={[styles.option, styles.optionStack, saving !== null && styles.off]}
              onPress={() => (saved ? unsave(range) : save(range))}
              disabled={saving !== null}
              accessibilityRole="button"
            >
              <ThemedText style={styles.optionLabel}>{t('memorization.practice.audioOnPhone')}</ThemedText>
              <ThemedText style={styles.optionText}>
                {saving !== null
                  ? t('memorization.practice.saving', { percent: Math.round(saving * 100) })
                  : t(saved ? 'memorization.practice.downloadedRemove' : 'memorization.practice.saveShort')}
              </ThemedText>
            </Pressable>
          ) : null}
          {VOICE_AVAILABLE ? (
            <Pressable style={[styles.option, styles.optionStack]} onPress={removeVoice} disabled={!voice.onPhone} accessibilityRole="button">
              <ThemedText style={styles.optionLabel}>{t('memorization.practice.voiceListener')}</ThemedText>
              <ThemedText style={styles.optionText}>
                {t(voice.onPhone ? 'memorization.practice.voiceOnPhoneRemove' : 'memorization.practice.voiceNotOnPhone')}
              </ThemedText>
            </Pressable>
          ) : null}
          {VOICE_AVAILABLE ? (
            <ThemedText style={styles.optionNote}>{t('memorization.practice.reciteBigSub')}</ThemedText>
          ) : null}
        </View>
      </BottomSheet>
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
  passes: { flexDirection: 'row', justifyContent: 'center', gap: Spacing.sm },
  pass: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: Palette.primaryShade3,
  },
  passOn: { backgroundColor: Palette.primaryShade3 },
  passCount: { width: undefined, minWidth: 96, paddingHorizontal: Spacing.md },
  passCountText: { fontFamily: Fonts.semiBold, fontSize: FontSizes.md, color: Palette.primaryShade4 },
  passText: { fontFamily: Fonts.semiBold, fontSize: FontSizes.md, color: Palette.base300 },
  burstLayer: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, alignItems: 'center', justifyContent: 'center' },
  burst: {
    width: 120,
    height: 120,
    borderRadius: 60,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Palette.primaryShade3,
  },
  burstText: { fontFamily: Fonts.semiBold, fontSize: 56, lineHeight: 66, color: Palette.white },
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
  counted: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.xs },
  plain: { alignItems: 'center', paddingVertical: Spacing.sm },
  peekRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs },
  selfPass: { fontFamily: Fonts.medium, fontSize: FontSizes.sm, color: Palette.primaryShade4 },
  plainText: { fontFamily: Fonts.medium, fontSize: FontSizes.sm, color: Palette.base400 },
  word: { fontFamily: 'AmiriQuran', fontSize: 26, lineHeight: LINE, color: Palette.white },
  chip: {
    minWidth: 40,
    alignItems: 'center',
    borderRadius: BorderRadius.full,
    backgroundColor: Palette.primaryShade1,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.sm,
  },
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
  listUnderPill: { paddingBottom: Spacing.xl + 48 },
  dock: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm,
    gap: Spacing.sm,
    backgroundColor: Palette.primaryShade1,
    borderTopLeftRadius: BorderRadius.lg,
    borderTopRightRadius: BorderRadius.lg,
  },
  pill: {
    position: 'absolute',
    end: Spacing.lg,
    top: -48,
    borderRadius: BorderRadius.full,
    backgroundColor: Palette.primary,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
  },
  pillText: { fontFamily: Fonts.medium, fontSize: FontSizes.sm, color: Palette.white },
  dockInfo: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.sm },
  dockInfoText: { flexShrink: 1, fontFamily: Fonts.regular, fontSize: FontSizes.xs, color: Palette.base400 },
  dockOptions: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  dockRow: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center' },
  dockSide: { flex: 1, alignItems: 'center' },
  dockItem: { alignItems: 'center', gap: Spacing.xs, minWidth: 72 },
  dockRound: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Palette.background,
  },
  dockMain: { width: 64, height: 64, borderRadius: 32, backgroundColor: Palette.primaryShade3 },
  dockLabel: { fontFamily: Fonts.medium, fontSize: FontSizes.xs, color: Palette.base300, textAlign: 'center' },
  options: { gap: Spacing.sm, paddingHorizontal: Spacing.lg, paddingBottom: Spacing.lg },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
    minHeight: 52,
    borderRadius: BorderRadius.lg,
    backgroundColor: Palette.primaryShade1,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
  },
  optionLabel: { flexShrink: 1, fontFamily: Fonts.semiBold, fontSize: FontSizes.md, color: Palette.white },
  optionValue: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs },
  optionText: {
    flexShrink: 1,
    fontFamily: Fonts.regular,
    fontSize: FontSizes.sm,
    color: Palette.base400,
  },
  optionStack: { flexDirection: 'column', alignItems: 'flex-start', justifyContent: 'center', gap: 2 },
  optionChip: { backgroundColor: Palette.background },
  optionNote: { fontFamily: Fonts.regular, fontSize: FontSizes.xs, color: Palette.base400 },
});
