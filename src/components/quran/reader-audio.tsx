import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Ionicons } from '@expo/vector-icons';

import { reciterNameKey, ReciterSheet } from '@/components/memorization/reciter-sheet';
import { ThemedText } from '@/components/themed-text';
import { BorderRadius, Fonts, FontSizes, Palette, Spacing } from '@/constants/theme';
import { useAyahAudio } from '@/hooks/use-ayah-audio';
import { useQuranPage } from '@/hooks/use-quran-page';
import { useReciter } from '@/hooks/use-reciter';
import { type ReciterId, saveRangeAudio } from '@/lib/memorize-offline';
import type { QuranVerse } from '@/lib/quran-api';
import { flipInRtl } from '@/lib/rtl';
import { type AyahRange, surahName } from '@/lib/surahs';

const surahOf = (verse: QuranVerse) => Number(verse.verse_key.split(':')[0]);

/** The page's ayahs as one range for each surah on it. */
function rangesOf(verses: readonly QuranVerse[]): AyahRange[] {
  const ranges: AyahRange[] = [];
  for (const verse of verses) {
    const surah = surahOf(verse);
    const last = ranges[ranges.length - 1];
    if (last?.surah === surah) last.to = verse.verse_number;
    else ranges.push({ surah, from: verse.verse_number, to: verse.verse_number });
  }
  return ranges;
}

async function savePage(
  reciter: ReciterId,
  verses: readonly QuranVerse[],
  onProgress: (fraction: number) => void,
  signal: { cancelled: boolean },
) {
  let before = 0;
  for (const range of rangesOf(verses)) {
    const size = range.to - range.from + 1;
    const done = before;
    await saveRangeAudio(reciter, range, (fraction) => onProgress((done + fraction * size) / verses.length), signal);
    before += size;
  }
}

/**
 * The player under the Qur'an reader: recites the page being read ayah by ayah, from the
 * phone, and asks for the next page when it reaches the end of one.
 */
export function ReaderAudio({
  page,
  translationId,
  onState,
  onPageListened,
  onTurnPage,
  onClose,
}: Readonly<{
  page: number;
  translationId: number | undefined;
  /** Tells which ayah is being recited, and whether anything is. */
  onState: (state: { verseKey: string | null; playing: boolean }) => void;
  /** Every ayah of the page has been heard to its end. */
  onPageListened: (page: number) => void;
  /** Asks for the next page; false when there is none. */
  onTurnPage: () => boolean;
  onClose: () => void;
}>) {
  const { t, i18n } = useTranslation();
  const insets = useSafeAreaInsets();
  const { data } = useQuranPage(page, translationId);
  const verses = data ?? NONE;
  const [reciter, setReciter] = useReciter();
  const [choosing, setChoosing] = useState(false);
  const [loading, setLoading] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);
  // Where on which page the recitation is or was, so pausing and going on keeps its place.
  const [place, setPlace] = useState({ page, index: 0 });
  // Where on the page the list being played began.
  const [base, setBase] = useState(0);
  const index = place.page === page ? Math.min(place.index, Math.max(verses.length - 1, 0)) : 0;
  // What the list being played started at, and which ayahs of the page have been heard.
  const run = useRef({ page, base: 0, heard: new Set<number>() });
  // Set when a page was turned by the player, for it to carry on with the new page.
  const carryOn = useRef(false);
  const leaving = useRef({ cancelled: false });
  useEffect(() => {
    const signal = leaving.current;
    signal.cancelled = false;
    return () => {
      signal.cancelled = true;
    };
  }, []);

  const sound = useAyahAudio(undefined, {
    onAyahEnd: (at) => {
      const current = run.current;
      current.heard.add(current.base + at);
      setPlace({ page: current.page, index: current.base + at + 1 });
    },
    onEnd: () => {
      const current = run.current;
      if (current.heard.size >= verses.length) onPageListened(current.page);
      carryOn.current = onTurnPage();
      if (!carryOn.current) setPlace({ page: current.page, index: 0 });
    },
  });
  const playing = sound.index !== null;

  async function start(from: number) {
    if (verses.length === 0) return;
    const signal = leaving.current;
    const startedOn = page;
    sound.stop();
    setFailed(false);
    setLoading(0);
    try {
      await savePage(reciter, verses, setLoading, signal);
    } catch {
      if (!signal.cancelled) {
        setLoading(null);
        setFailed(true);
      }
      return;
    }
    if (signal.cancelled) return;
    setLoading(null);
    // The page was turned by hand while its recitation was being fetched.
    if (latest.current.page !== startedOn) return;
    if (run.current.page !== page) run.current = { page, base: from, heard: new Set() };
    else run.current.base = from;
    setPlace({ page, index: from });
    setBase(from);
    sound.playList(
      reciter,
      verses.slice(from).map((verse) => ({ surah: surahOf(verse), ayah: verse.verse_number })),
    );
  }

  const latest = useRef({ page, start, stop: sound.stop });
  useEffect(() => {
    latest.current = { page, start, stop: sound.stop };
  });

  // A new page: carry on when the player turned it, stop when the reader did.
  const ready = verses.length > 0;
  useEffect(() => {
    if (!ready) return;
    if (carryOn.current) {
      carryOn.current = false;
      latest.current.start(0);
    } else if (run.current.page !== page) {
      latest.current.stop();
    }
  }, [page, ready]);

  const verseKey = playing ? (verses[base + (sound.index ?? 0)]?.verse_key ?? null) : null;
  const tell = useRef(onState);
  useEffect(() => {
    tell.current = onState;
  });
  useEffect(() => {
    tell.current({ verseKey, playing: playing || loading !== null });
  }, [verseKey, playing, loading]);
  useEffect(() => () => tell.current({ verseKey: null, playing: false }), []);

  const shown = verses[index];
  const busy = loading !== null;
  const title = shown
    ? `${surahName(surahOf(shown), i18n.language)} ${shown.verse_number.toLocaleString(i18n.language)}`
    : ' ';
  const wrong = busy
    ? null
    : failed
      ? t('memorization.practice.saveFailed')
      : sound.failed
        ? t('memorization.practice.audioFailed')
        : null;

  function next() {
    if (index + 1 < verses.length) start(index + 1);
    else {
      sound.stop();
      carryOn.current = onTurnPage();
    }
  }

  return (
    <View style={[styles.bar, { paddingBottom: insets.bottom + Spacing.sm }]}>
      <Pressable
        style={styles.words}
        onPress={() => setChoosing(true)}
        disabled={playing || busy}
        accessibilityRole="button"
        accessibilityLabel={`${title}, ${wrong ?? t('memorization.practice.reciterNow', { name: t(reciterNameKey(reciter)) })}`}
      >
        <ThemedText style={styles.title} numberOfLines={1}>
          {title}
        </ThemedText>
        <ThemedText style={styles.sub} numberOfLines={wrong ? 3 : 1}>
          {busy
            ? t('memorization.practice.saving', { percent: Math.round((loading ?? 0) * 100) })
            : (wrong ?? t(reciterNameKey(reciter)))}
        </ThemedText>
      </Pressable>
      <Pressable
        onPress={() => start(Math.max(0, index - 1))}
        disabled={busy}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel={t('quranReader.audioPrevious')}
      >
        <Ionicons name="play-skip-back" size={20} color={Palette.base300} style={flipInRtl} />
      </Pressable>
      <Pressable
        style={[styles.main, busy && styles.off]}
        onPress={() => (playing ? sound.stop() : start(index))}
        disabled={busy}
        accessibilityRole="button"
        accessibilityLabel={t(playing ? 'quranReader.audioPause' : 'quranReader.audioPlay')}
      >
        <Ionicons
          name={busy ? 'cloud-download-outline' : playing ? 'pause' : 'play'}
          size={18}
          color={Palette.white}
        />
      </Pressable>
      <Pressable
        onPress={next}
        disabled={busy}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel={t('quranReader.audioNext')}
      >
        <Ionicons name="play-skip-forward" size={20} color={Palette.base300} style={flipInRtl} />
      </Pressable>
      <Pressable onPress={onClose} hitSlop={8} accessibilityRole="button" accessibilityLabel={t('quranReader.audioClose')}>
        <Ionicons name="close" size={22} color={Palette.base300} />
      </Pressable>
      <ReciterSheet visible={choosing} reciter={reciter} onChoose={setReciter} onClose={() => setChoosing(false)} />
    </View>
  );
}

const NONE: QuranVerse[] = [];

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingTop: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    backgroundColor: Palette.primaryShade1,
    borderTopLeftRadius: BorderRadius.lg,
    borderTopRightRadius: BorderRadius.lg,
  },
  words: { flex: 1 },
  title: { fontFamily: Fonts.medium, fontSize: FontSizes.sm, color: Palette.white },
  sub: { fontFamily: Fonts.regular, fontSize: FontSizes.xs, color: Palette.base400 },
  main: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Palette.primary,
  },
  off: { opacity: 0.45 },
});
