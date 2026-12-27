import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  AppState,
  FlatList,
  type ListViewToken,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Pressable,
  ScrollView,
  type ScrollViewInstance,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useKeepAwake } from 'expo-keep-awake';
import { Stack, useFocusEffect, useLocalSearchParams, usePreventRemove, useRouter } from 'expo-router';

import { Ionicons } from '@expo/vector-icons';
import { useQueryClient } from '@tanstack/react-query';

import { ProgressBar } from '@/components/progress-bar';
import { ReaderAudio } from '@/components/quran/reader-audio';
import { SurahFrame } from '@/components/surah-frame';
import { ThemedButton } from '@/components/themed-button';
import { ThemedText } from '@/components/themed-text';
import { BorderRadius, Fonts, FontSizes, Palette, Spacing } from '@/constants/theme';
import { useLanguage } from '@/context/language';
import { type QuranSession, sessionProgress, useQuranSession } from '@/context/quran-session-context';
import { useLogActivity } from '@/hooks/use-activity-log';
import { AUDIO_AVAILABLE } from '@/hooks/use-ayah-audio';
import { useDailySummary } from '@/hooks/use-daily-summary';
import { mushafFontQuery, useMushafFont, useSurahNamesFont } from '@/hooks/use-mushaf-font';
import { useQuranChapters } from '@/hooks/use-quran-chapters';
import { useQuranPage, useSavedArabicPage } from '@/hooks/use-quran-page';
import { alertLogNotSaved } from '@/lib/log-error';
import { surahNameGlyphs } from '@/lib/mushaf-fonts';
import {
  fetchPageVerses,
  type QuranChapter,
  type QuranVerse,
  toArabicNumerals,
  TOTAL_QURAN_PAGES,
  TRANSLATION_IDS,
} from '@/lib/quran-api';
import {
  chapterOfPage,
  DEFAULT_READER_PREFS,
  juzOfPage,
  readBookmarks,
  type ReaderPrefs,
  readReaderPrefs,
  saveLastPage,
  saveReaderPrefs,
  TEXT_SCALES,
  toggleBookmark,
} from '@/lib/quran-reader-prefs';
import { flipInRtl } from '@/lib/rtl';

type Params = {
  configId: string;
  categoryId: string;
  mode: string;
  target: string;
  targetMin: string;
  startPage: string;
};

type PageItem =
  | { type: 'surah'; chapter: QuranChapter }
  | { type: 'verse'; verse: QuranVerse };

type BlobItem =
  | { type: 'surah'; chapter: QuranChapter }
  | { type: 'blob'; key: string; verses: QuranVerse[] };

type PaperMode = 'light' | 'dark';

type PaperTheme = {
  pageBg: string;
  cardBg: string;
  arabicText: string;
  translationText: string;
  verseRefColor: string;
  verseRefBg: string;
  divider: string;
  bismillahText: string;
  pageNumColor: string;
  frameLine: string;
  framePattern: string;
};

const LIGHT_THEME: PaperTheme = {
  pageBg: '#F5EDD8',
  cardBg: 'rgba(0,0,0,0.05)',
  arabicText: '#1A1008',
  translationText: '#4A3520',
  verseRefColor: '#8B6914',
  verseRefBg: 'rgba(139,105,20,0.14)',
  divider: 'rgba(0,0,0,0.1)',
  bismillahText: '#1A1008',
  pageNumColor: '#8B6914',
  frameLine: '#A08A5B',
  framePattern: '#BCA97E',
};

const DARK_THEME: PaperTheme = {
  pageBg: Palette.background,
  cardBg: Palette.primaryShade1,
  arabicText: Palette.white,
  translationText: Palette.base400,
  verseRefColor: Palette.primaryShade4,
  verseRefBg: Palette.secondaryTint,
  divider: Palette.background,
  bismillahText: Palette.white,
  pageNumColor: Palette.base500,
  frameLine: '#6E7B7B',
  framePattern: '#4A5757',
};

// Pages ordered right-to-left so page 1 appears on the right and
// swiping right advances forward — matching a physical Quran.
const ALL_PAGES_RTL = Array.from({ length: TOTAL_QURAN_PAGES }, (_, i) => TOTAL_QURAN_PAGES - i);
const VIEWABILITY_CONFIG = { viewAreaCoveragePercentThreshold: 50 };
const NOOP = () => {};
// Behind the ayah being recited, on either paper.
const RECITED = 'rgba(63,163,158,0.24)';

function todayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function getChapterIdForVerse(verseKey: string): number {
  return Number.parseInt(verseKey.split(':')[0], 10);
}

function stripHtml(raw: string): string {
  // Footnote markers are numbers in <sup>; without their notes they only add noise.
  const text = raw.replace(/<sup[^>]*>.*?<\/sup>/g, '');
  let result = '';
  let inTag = false;
  for (const ch of text) {
    if (ch === '<') { inTag = true; continue; }
    if (ch === '>') { inTag = false; continue; }
    if (!inTag) result += ch;
  }
  return result.trim();
}

// ─── Progress header ──────────────────────────────────────────────────────────

function ProgressHeader({
  mode,
  showProgress,
  pagesRead,
  liveSeconds,
  targetMin,
  paperMode,
  showTranslation,
  hasTranslationSupport,
  onBack,
  onTogglePaper,
  onToggleTranslation,
  onChangeTextSize,
}: Readonly<{
  mode: string;
  showProgress: boolean;
  pagesRead: number;
  liveSeconds: number;
  targetMin: number;
  paperMode: PaperMode;
  showTranslation: boolean;
  hasTranslationSupport: boolean;
  onBack: () => void;
  onTogglePaper: () => void;
  onToggleTranslation: () => void;
  onChangeTextSize: () => void;
}>) {
  const { t } = useTranslation();
  const isPages = mode === 'pages';
  const done = isPages ? pagesRead : Math.floor(liveSeconds / 60);
  const progress = targetMin > 0 ? Math.min(done / targetMin, 1) * 100 : 0;
  const progressLabel = isPages
    ? t('quranReader.pagesProgress', { done, target: targetMin })
    : t('quranReader.timeProgress', { done, target: targetMin });

  return (
    <View style={styles.header}>
      <Pressable
        style={styles.headerBtn}
        onPress={onBack}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel={t('quranReader.backLabel')}
      >
        <Ionicons name="chevron-back" size={22} color={Palette.white} style={flipInRtl} />
      </Pressable>
      <View style={styles.progressArea}>
        {showProgress ? (
          <>
            <ThemedText style={styles.progressLabel}>{progressLabel}</ThemedText>
            <ProgressBar progress={progress} />
          </>
        ) : null}
      </View>
      {hasTranslationSupport && showTranslation ? (
        <Pressable
          style={styles.headerBtn}
          onPress={onChangeTextSize}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={t('quranReader.textSizeLabel')}
        >
          <Ionicons name="text-outline" size={20} color={Palette.white} />
        </Pressable>
      ) : null}
      {hasTranslationSupport ? (
        <Pressable
          style={styles.headerBtn}
          onPress={onToggleTranslation}
          hitSlop={8}
          accessibilityRole="switch"
          accessibilityState={{ checked: showTranslation }}
          accessibilityLabel={t('quranReader.translationLabel')}
        >
          <Ionicons
            name="globe-outline"
            size={20}
            color={showTranslation ? Palette.accent : Palette.base500}
          />
        </Pressable>
      ) : null}
      <Pressable
        style={styles.headerBtn}
        onPress={onTogglePaper}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel={t(paperMode === 'light' ? 'quranReader.darkPageLabel' : 'quranReader.lightPageLabel')}
      >
        <Ionicons
          name={paperMode === 'light' ? 'moon-outline' : 'sunny-outline'}
          size={20}
          color={Palette.white}
        />
      </Pressable>
    </View>
  );
}

// ─── Surah banner ─────────────────────────────────────────────────────────────

function SurahBanner({
  chapter,
  theme,
  compact,
}: Readonly<{
  chapter: QuranChapter;
  theme: PaperTheme;
  /** On the mushaf page every point of height counts towards fitting the screen. */
  compact?: boolean;
}>) {
  const showBismillah = chapter.id !== 1 && chapter.id !== 9;
  const namesFont = useSurahNamesFont();
  return (
    <View style={[styles.surahBanner, compact && styles.surahBannerCompact]}>
      <SurahFrame
        title={namesFont ? surahNameGlyphs(chapter.id) : `سورة ${chapter.name_arabic}`}
        calligraphyFont={namesFont}
        colors={{
          line: theme.frameLine,
          pattern: theme.framePattern,
          background: theme.pageBg,
          title: theme.arabicText,
        }}
      />
      {showBismillah ? (
        <ThemedText style={[styles.bismillah, compact && styles.bismillahCompact, { color: theme.bismillahText }]}>
          {'\uFDFD'}
        </ThemedText>
      ) : null}
    </View>
  );
}

// Scrolls a page by itself so the ayah being recited stays in sight.
function useKeepInSight() {
  const ref = useRef<ScrollViewInstance>(null);
  const seen = useRef({ offset: 0, height: 0 });
  const show = useCallback((top: number, bottom: number) => {
    const { offset, height } = seen.current;
    if (height === 0) return;
    if (top < offset || bottom - top > height) {
      ref.current?.scrollTo({ y: Math.max(0, top - Spacing.sm), animated: true });
    } else if (bottom > offset + height) {
      ref.current?.scrollTo({ y: bottom - height + Spacing.sm, animated: true });
    }
  }, []);
  const onScroll = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    seen.current.offset = e.nativeEvent.contentOffset.y;
  }, []);
  const onHeight = useCallback((height: number) => {
    seen.current.height = height;
  }, []);
  return { ref, show, onScroll, onHeight };
}

// ─── Verse card (translation mode) ───────────────────────────────────────────

function VerseCard({
  verse,
  theme,
  family,
  textScale,
  recited,
  onPlaced,
}: Readonly<{
  verse: QuranVerse;
  theme: PaperTheme;
  family?: string;
  textScale: number;
  recited: boolean;
  onPlaced: (verseKey: string, top: number, height: number) => void;
}>) {
  const rawTranslation = verse.translations?.[0]?.text;
  const translation = rawTranslation ? stripHtml(rawTranslation) : undefined;

  return (
    <View
      style={[styles.verseCard, { backgroundColor: recited ? RECITED : theme.cardBg }]}
      onLayout={(e) => onPlaced(verse.verse_key, e.nativeEvent.layout.y, e.nativeEvent.layout.height)}
    >
      <View style={[styles.verseRefBadge, { backgroundColor: theme.verseRefBg }]}>
        <ThemedText style={[styles.verseRefText, { color: theme.verseRefColor }]}>
          {verse.verse_key}
        </ThemedText>
      </View>
      {family && verse.words ? (
        <Text
          allowFontScaling={false}
          style={[
            styles.mushafVerse,
            { fontFamily: family, color: theme.arabicText, fontSize: 25 * textScale, lineHeight: 50 * textScale },
          ]}
        >
          {verse.words.map((word, i) => (
            <Fragment key={i}>
              {word.char_type_name === 'end' ? (
                <Text style={{ color: theme.verseRefColor }}>{word.code_v1}</Text>
              ) : (
                word.code_v1
              )}
              {/* The glyphs carry their own spacing; this only lets the line wrap between words. */}
              {'\u200B'}
            </Fragment>
          ))}
        </Text>
      ) : (
        <ThemedText
          style={[
            styles.arabicText,
            { color: theme.arabicText, fontSize: 22 * textScale, lineHeight: 62 * textScale },
          ]}
        >
          {verse.text_uthmani}
        </ThemedText>
      )}
      {translation ? (
        <>
          <View style={[styles.verseDivider, { backgroundColor: theme.divider }]} />
          <ThemedText
            style={[
              styles.translationText,
              { color: theme.translationText, fontSize: FontSizes.sm * textScale, lineHeight: 21 * textScale },
            ]}
          >
            {translation}
          </ThemedText>
        </>
      ) : null}
    </View>
  );
}

// ─── Mushaf lines (the printed Madinah page, line for line) ──────────────────

// Every full line of a mushaf page font is this many ems wide.
const MUSHAF_LINE_EMS = 14.6;
const MUSHAF_LINE_HEIGHT = 1.95;
// To fit a page on screen the lines move closer first, down to this; tighter and the marks collide.
const MIN_MUSHAF_LINE_HEIGHT = 1.6;
// The text itself never shrinks: a line narrower than the page reads as a different, smaller book.
// A page that still doesn't fit scrolls.
const MIN_MUSHAF_SCALE = 1;

const mushafFontSize = (width: number, scale: number) => (width / MUSHAF_LINE_EMS) * scale;

function countMushafLines(verses: readonly QuranVerse[]): number {
  const lines = new Set<number>();
  for (const verse of verses) for (const word of verse.words ?? []) lines.add(word.line_number);
  return lines.size;
}

function MushafLines({
  verses,
  family,
  width,
  scale,
  lineHeight,
  theme,
  recitedKey,
  onRecitedAt,
}: Readonly<{
  verses: QuranVerse[];
  family: string;
  width: number;
  scale: number;
  lineHeight: number;
  theme: PaperTheme;
  recitedKey: string | null;
  /** Where on the page the lines of the ayah being recited are. */
  onRecitedAt: (top: number, bottom: number) => void;
}>) {
  const lines = useMemo(() => {
    const byLine = new Map<number, { text: string; end: boolean; key: string }[]>();
    for (const verse of verses) {
      for (const word of verse.words ?? []) {
        const line = byLine.get(word.line_number) ?? [];
        line.push({ text: word.code_v1, end: word.char_type_name === 'end', key: verse.verse_key });
        byLine.set(word.line_number, line);
      }
    }
    return [...byLine.entries()].sort((a, b) => a[0] - b[0]);
  }, [verses]);

  const fontSize = mushafFontSize(width, scale);
  const placed = useRef({ top: 0, lines: new Map<number, { y: number; height: number }>() });
  useEffect(() => {
    if (!recitedKey) return;
    const spots = lines
      .filter(([, words]) => words.some((word) => word.key === recitedKey))
      .map(([lineNumber]) => placed.current.lines.get(lineNumber))
      .filter((spot) => spot !== undefined);
    if (spots.length === 0) return;
    const last = spots[spots.length - 1];
    onRecitedAt(placed.current.top + spots[0].y, placed.current.top + last.y + last.height);
  }, [recitedKey, lines, onRecitedAt]);

  return (
    <View
      onLayout={(e) => {
        placed.current.top = e.nativeEvent.layout.y;
      }}
    >
      {lines.map(([lineNumber, words]) => (
        <Text
          key={lineNumber}
          onLayout={(e) => {
            placed.current.lines.set(lineNumber, { y: e.nativeEvent.layout.y, height: e.nativeEvent.layout.height });
          }}
          numberOfLines={1}
          adjustsFontSizeToFit
          allowFontScaling={false}
          style={[
            styles.mushafLine,
            { fontFamily: family, fontSize, lineHeight: fontSize * lineHeight, color: theme.arabicText },
          ]}
        >
          {words.map((word, i) =>
            word.end || word.key === recitedKey ? (
              <Text
                key={i}
                style={[
                  word.end ? { color: theme.verseRefColor } : null,
                  word.key === recitedKey ? styles.recited : null,
                ]}
              >
                {word.text}
              </Text>
            ) : (
              word.text
            ),
          )}
        </Text>
      ))}
    </View>
  );
}

// ─── Blob page content (no translation) ──────────────────────────────────────

function BlobPageContent({
  pageNumber,
  verses,
  chapters,
  theme,
  recitedKey,
}: Readonly<{
  pageNumber: number;
  verses: QuranVerse[];
  chapters: QuranChapter[] | undefined;
  theme: PaperTheme;
  recitedKey: string | null;
}>) {
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const hasGlyphs = verses.every((v) => v.words && v.words.length > 0);
  const { family, failed } = useMushafFont(pageNumber, hasGlyphs);
  const { ref: scroller, show, onScroll, onHeight } = useKeepInSight();

  const blobItems = useMemo<BlobItem[]>(() => {
    const result: BlobItem[] = [];
    let currentChapterId = -1;
    let groupVerses: QuranVerse[] = [];

    for (const v of verses) {
      const chapterId = getChapterIdForVerse(v.verse_key);

      if (chapterId !== currentChapterId) {
        if (groupVerses.length > 0) {
          result.push({ type: 'blob', key: groupVerses[0].verse_key, verses: [...groupVerses] });
          groupVerses = [];
        }
        if (v.verse_number === 1) {
          const ch = chapters?.find((c) => c.id === chapterId);
          if (ch) result.push({ type: 'surah', chapter: ch });
        }
        currentChapterId = chapterId;
      }
      groupVerses.push(v);
    }

    if (groupVerses.length > 0) {
      result.push({ type: 'blob', key: groupVerses[0].verse_key, verses: [...groupVerses] });
    }

    return result;
  }, [verses, chapters]);

  // Shrink the text until the whole page fits the screen, as a printed page does. Everything
  // that isn't a line of text (banners, page number, padding) keeps its size.
  const lineWidth = width - Spacing.md * 2;
  const [viewportHeight, setViewportHeight] = useState(0);
  const [fixedHeight, setFixedHeight] = useState<number | null>(null);
  // Height of all text lines at full size, per unit of line height.
  const linesUnit = countMushafLines(verses) * mushafFontSize(lineWidth, 1);
  let fitLineHeight = MUSHAF_LINE_HEIGHT;
  let fitScale = 1;
  if (viewportHeight > 0 && fixedHeight !== null && linesUnit > 0) {
    const room = viewportHeight - fixedHeight;
    fitLineHeight = Math.min(MUSHAF_LINE_HEIGHT, Math.max(MIN_MUSHAF_LINE_HEIGHT, room / linesUnit));
    fitScale = Math.min(1, Math.max(MIN_MUSHAF_SCALE, room / (linesUnit * fitLineHeight)));
  }

  // Wait for the page's mushaf font; if it can't be fetched, fall back to plain text.
  if (hasGlyphs && !family && !failed) {
    return (
      <View style={[styles.pageCenter, { backgroundColor: theme.pageBg }]}>
        <ActivityIndicator color={Palette.primary} />
      </View>
    );
  }

  return (
    <ScrollView
      style={[styles.pageScroll, { backgroundColor: theme.pageBg }]}
      contentContainerStyle={[styles.pageContent, styles.pageContentMushaf]}
      showsVerticalScrollIndicator={false}
      ref={scroller}
      scrollEventThrottle={32}
      onScroll={onScroll}
      onLayout={(e) => {
        onHeight(e.nativeEvent.layout.height);
        setViewportHeight(e.nativeEvent.layout.height);
      }}
      onContentSizeChange={(_, contentHeight) => {
        if (!family) return;
        const fixed = Math.round(contentHeight - linesUnit * fitScale * fitLineHeight);
        if (fixedHeight === null || Math.abs(fixed - fixedHeight) > 2) setFixedHeight(fixed);
      }}
    >
      {blobItems.map((item) => {
        if (item.type === 'surah') {
          return <SurahBanner key={`surah-${item.chapter.id}`} chapter={item.chapter} theme={theme} compact />;
        }
        if (family) {
          return (
            <MushafLines
              key={item.key}
              verses={item.verses}
              family={family}
              width={lineWidth}
              scale={fitScale}
              lineHeight={fitLineHeight}
              theme={theme}
              recitedKey={recitedKey}
              onRecitedAt={show}
            />
          );
        }
        return (
          <ThemedText key={item.key} style={[styles.verseText, { color: theme.arabicText }]}>
            {item.verses.map((v, i) => (
              <Fragment key={v.verse_key}>
                <Text style={v.verse_key === recitedKey ? styles.recited : null}>{v.text_uthmani}</Text>
                {'\u00A0'}
                {/* Plain Text so the marker keeps AmiriQuran, which draws the number inside U+06DD. */}
                <Text style={{ color: theme.verseRefColor }}>
                  {'\u06DD'}{toArabicNumerals(v.verse_number)}
                </Text>
                {i < item.verses.length - 1 ? ' ' : ''}
              </Fragment>
            ))}
          </ThemedText>
        );
      })}
      <ThemedText style={[styles.pageNumber, styles.pageNumberMushaf, { color: theme.pageNumColor }]}>
        {t('quranReader.pageIndicator', { page: pageNumber })}
      </ThemedText>
    </ScrollView>
  );
}

// ─── Card page content (with translation) ────────────────────────────────────

function CardPageContent({
  pageNumber,
  verses,
  chapters,
  theme,
  textScale,
  recitedKey,
}: Readonly<{
  pageNumber: number;
  verses: QuranVerse[];
  chapters: QuranChapter[] | undefined;
  theme: PaperTheme;
  textScale: number;
  recitedKey: string | null;
}>) {
  const { t } = useTranslation();
  const hasGlyphs = verses.every((v) => v.words && v.words.length > 0);
  const { family } = useMushafFont(pageNumber, hasGlyphs);
  const { ref: scroller, show, onScroll, onHeight } = useKeepInSight();
  const cards = useRef(new Map<string, { top: number; height: number }>());
  const place = useCallback((verseKey: string, top: number, height: number) => {
    cards.current.set(verseKey, { top, height });
  }, []);
  useEffect(() => {
    const card = recitedKey ? cards.current.get(recitedKey) : undefined;
    if (card) show(card.top, card.top + card.height);
  }, [recitedKey, show]);

  const pageItems = useMemo<PageItem[]>(() => {
    if (!chapters) return verses.map((v) => ({ type: 'verse' as const, verse: v }));
    const result: PageItem[] = [];
    let lastChapterId = -1;
    for (const v of verses) {
      const chapterId = getChapterIdForVerse(v.verse_key);
      if (v.verse_number === 1 && chapterId !== lastChapterId) {
        const ch = chapters.find((c) => c.id === chapterId);
        if (ch) result.push({ type: 'surah', chapter: ch });
        lastChapterId = chapterId;
      }
      result.push({ type: 'verse', verse: v });
    }
    return result;
  }, [verses, chapters]);

  return (
    <ScrollView
      style={[styles.pageScroll, { backgroundColor: theme.pageBg }]}
      contentContainerStyle={styles.pageContent}
      showsVerticalScrollIndicator={false}
      ref={scroller}
      scrollEventThrottle={32}
      onScroll={onScroll}
      onLayout={(e) => onHeight(e.nativeEvent.layout.height)}
    >
      {pageItems.map((item) => {
        if (item.type === 'surah') {
          return <SurahBanner key={`surah-${item.chapter.id}`} chapter={item.chapter} theme={theme} />;
        }
        return <VerseCard
            key={item.verse.verse_key}
            verse={item.verse}
            theme={theme}
            family={family}
            textScale={textScale}
            recited={item.verse.verse_key === recitedKey}
            onPlaced={place}
          />;
      })}
      <ThemedText style={[styles.pageNumber, { color: theme.pageNumColor }]}>
        {t('quranReader.pageIndicator', { page: pageNumber })}
      </ThemedText>
    </ScrollView>
  );
}

// ─── Page container ───────────────────────────────────────────────────────────

function QuranPageView({
  pageNumber,
  chapters,
  translationId,
  theme,
  textScale,
  recitedKey,
  onReadyChange,
}: Readonly<{
  pageNumber: number;
  chapters: QuranChapter[] | undefined;
  translationId: number | undefined;
  theme: PaperTheme;
  textScale: number;
  recitedKey: string | null;
  onReadyChange: (page: number, ready: boolean) => void;
}>) {
  const { t } = useTranslation();
  const page = useQuranPage(pageNumber, translationId);
  const { isError, refetch } = page;
  // Offline with the Quran saved in another language: show its Arabic rather than an error.
  const saved = useSavedArabicPage(pageNumber, isError && translationId !== undefined);
  const verses = page.data ?? (isError ? saved.data : undefined);
  const isPending = page.isPending || (isError && translationId !== undefined && saved.isPending);
  const ready = !isPending && !!verses;
  useEffect(() => {
    onReadyChange(pageNumber, ready);
  }, [onReadyChange, pageNumber, ready]);

  if (isPending) {
    return (
      <View style={[styles.pageCenter, { backgroundColor: theme.pageBg }]}>
        <ActivityIndicator color={Palette.primary} />
      </View>
    );
  }

  if (!verses) {
    return (
      <View style={[styles.pageCenter, { backgroundColor: theme.pageBg }]}>
        <ThemedText style={styles.errorText}>{t('quranReader.pageError')}</ThemedText>
        <Pressable style={styles.retryBtn} onPress={() => refetch()} accessibilityRole="button">
          <ThemedText style={styles.retryLabel}>{t('quranReader.retryPage')}</ThemedText>
        </Pressable>
      </View>
    );
  }

  if (translationId !== undefined) {
    return (
      <CardPageContent
        pageNumber={pageNumber}
        verses={verses}
        chapters={chapters}
        theme={theme}
        textScale={textScale}
        recitedKey={recitedKey}
      />
    );
  }

  return (
    <BlobPageContent
      pageNumber={pageNumber}
      verses={verses}
      chapters={chapters}
      theme={theme}
      recitedKey={recitedKey}
    />
  );
}

// ─── Target met prompt ────────────────────────────────────────────────────────

function TargetMetPrompt({
  mode,
  pagesRead,
  liveSeconds,
  onSubmit,
  onKeepReading,
  isLogging,
  listened = false,
}: Readonly<{
  mode: string;
  pagesRead: number;
  liveSeconds: number;
  onSubmit: () => void;
  onKeepReading: () => void;
  isLogging: boolean;
  /** Some of the pages were listened to: those are only logged when the user says so. */
  listened?: boolean;
}>) {
  const { t } = useTranslation();
  const isPages = mode === 'pages';
  const summaryValue = isPages ? pagesRead : Math.floor(liveSeconds / 60);
  const summaryLabel = isPages
    ? t('goalConfig.quran.pages', { count: summaryValue })
    : t('goalConfig.quran.mins', { count: summaryValue });

  return (
    <View style={styles.promptOverlay}>
      <View style={styles.promptCard}>
        <Ionicons name="checkmark-circle" size={48} color={Palette.accent} />
        <ThemedText style={styles.promptTitle}>{t('quranReader.targetMetTitle')}</ThemedText>
        <ThemedText style={styles.promptSubtitle}>
          {t(listened ? 'quranReader.listenedSubtitle' : 'quranReader.targetMetSubtitle', { value: summaryLabel })}
        </ThemedText>
        <View style={styles.promptActions}>
          <ThemedButton
            label={t('quranReader.submitProgress')}
            onPress={onSubmit}
            loading={isLogging}
            fullWidth
          />
          <ThemedButton
            label={t(listened ? 'quranReader.notNow' : 'quranReader.keepReading')}
            variant="secondary"
            onPress={onKeepReading}
            fullWidth
          />
        </View>
      </View>
    </View>
  );
}

// ─── Reader screen ────────────────────────────────────────────────────────────

export default function QuranReaderScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const params = useLocalSearchParams<Params>();
  const startPageNum = Number.parseInt(params.startPage ?? '1', 10) || 1;
  const targetMinNum = Number.parseInt(params.targetMin ?? '1', 10) || 1;
  // Opened without a goal: just reading, nothing is timed or logged.
  const hasGoal = !!params.configId;

  const { language, languageLoaded } = useLanguage();
  const hasTranslationSupport = languageLoaded && TRANSLATION_IDS[language] !== undefined;
  const [prefs, setPrefs] = useState<ReaderPrefs>(DEFAULT_READER_PREFS);
  const { showTranslation, paperMode, textScale } = prefs;
  useEffect(() => {
    readReaderPrefs().then(setPrefs).catch(() => {});
  }, []);
  function updatePrefs(change: Partial<ReaderPrefs>) {
    const next = { ...prefs, ...change };
    setPrefs(next);
    saveReaderPrefs(next);
  }
  const [currentPage, setCurrentPage] = useState(startPageNum);
  const [bookmarks, setBookmarks] = useState<number[]>([]);
  useEffect(() => {
    readBookmarks().then(setBookmarks).catch(() => {});
  }, []);
  const isBookmarked = bookmarks.includes(currentPage);

  const theme = paperMode === 'light' ? LIGHT_THEME : DARK_THEME;
  const effectiveTranslationId =
    showTranslation && hasTranslationSupport ? TRANSLATION_IDS[language] : undefined;

  const {
    session,
    pagesRead,
    liveSeconds,
    isTargetMet,
    initSession,
    onPageChange,
    pauseReading,
    resumeReading,
    setPageReady,
    setBaseline,
    markPrompted,
    addCountedPages,
    clearSession,
  } = useQuranSession();
  const { data: chapters } = useQuranChapters();
  const { mutate: logActivity, isPending: isLogging } = useLogActivity();
  const queryClient = useQueryClient();

  // Asked once per session: answering marks it, so reopening the reader doesn't ask again.
  const showPrompt = hasGoal && isTargetMet && !!session && !session.prompted;

  // What is already logged for today. The server replaces the day's value on every log,
  // so each log sends this plus what the session has added.
  const { data: todaySummary, isFetching: summaryFetching } = useDailySummary(todayKey());
  const loggedToday = useMemo(() => {
    if (!session || !todaySummary) return 0;
    const logged = todaySummary.categories.find((c) => c.category.id === session.categoryId)?.value;
    const raw = session.mode === 'pages' ? logged?.pages : logged?.duration;
    return typeof raw === 'number' ? raw : Number.parseInt(String(raw ?? '0'), 10) || 0;
  }, [session, todaySummary]);
  const loggedTodayRef = useRef(0);
  useEffect(() => {
    loggedTodayRef.current = loggedToday;
    if (session && session.baseline === undefined && todaySummary && !summaryFetching) setBaseline(loggedToday);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session, todaySummary, summaryFetching, loggedToday]);

  // Listening. A page that was listened to is counted, but only logged when the user says so.
  const [audioOpen, setAudioOpen] = useState(false);
  const [recited, setRecited] = useState<{ verseKey: string | null; playing: boolean }>({
    verseKey: null,
    playing: false,
  });
  const [listened, setListened] = useState<number[]>([]);
  const [listenAsked, setListenAsked] = useState(false);
  const countsPages = hasGoal && session?.mode === 'pages';
  const unlogged = countsPages ? listened.filter((page) => !session.countedPages.includes(page)) : [];
  const pagesShown = pagesRead + unlogged.length;
  const askListened =
    countsPages && unlogged.length > 0 && !listenAsked && !showPrompt && pagesShown >= session.targetMin;
  const listRef = useRef<FlatList<number>>(null);

  const lastLoggedRef = useRef<number | null>(null);
  const submittedRef = useRef(false);

  function logSession(s: QuranSession, callbacks?: { onSuccess?: () => void; onError?: (e: unknown) => void }) {
    // Never lower the day's log, e.g. when more was entered by hand while a session was open.
    const total = Math.max((s.baseline ?? 0) + sessionProgress(s), loggedTodayRef.current);
    lastLoggedRef.current = total;
    logActivity(
      {
        category_id: s.categoryId,
        user_deed_config_id: s.configId,
        date: todayKey(),
        value: s.mode === 'pages' ? { pages: total } : { duration: total },
      },
      callbacks,
    );
  }

  // Leaving the reader saves whatever was read, even below the target.
  function pauseAndSave() {
    if (submittedRef.current) return;
    const s = pauseReading();
    if (!s?.configId || sessionProgress(s) === 0) return;
    const total = (s.baseline ?? 0) + sessionProgress(s);
    if (total <= loggedTodayRef.current || lastLoggedRef.current === total) return;
    logSession(s);
  }
  const currentPageRef = useRef(startPageNum);
  useKeepAwake();

  const readyPagesRef = useRef(new Map<number, boolean>());
  const setPageReadyRef = useRef<(ready: boolean) => void>(NOOP);
  // While a pages goal is being listened to, the reading clock stands still: time with the
  // page open would otherwise count it as read, and that is saved without asking.
  const heldRef = useRef(false);
  const handleReadyChange = useCallback((page: number, ready: boolean) => {
    readyPagesRef.current.set(page, ready);
    if (page === currentPageRef.current) setPageReadyRef.current(ready && !heldRef.current);
  }, []);
  const held = recited.playing && countsPages;
  useEffect(() => {
    heldRef.current = held;
    setPageReadyRef.current(!held && (readyPagesRef.current.get(currentPageRef.current) ?? false));
  }, [held]);
  useEffect(() => {
    setPageReadyRef.current(readyPagesRef.current.get(currentPageRef.current) ?? false);
    return () => setPageReadyRef.current(true);
  }, []);

  useEffect(() => {
    saveLastPage(startPageNum);
  }, [startPageNum]);

  const pauseRef = useRef(NOOP);
  const resumeRef = useRef(NOOP);
  const onPageChangeRef = useRef<(from: number, to: number) => void>(NOOP);
  const translationIdRef = useRef(effectiveTranslationId);

  function prefetchAhead(fromPage: number) {
    const tid = translationIdRef.current;
    for (let i = 1; i <= 3; i++) {
      const p = fromPage + i;
      if (p > TOTAL_QURAN_PAGES) break;
      queryClient.prefetchQuery(mushafFontQuery(p)).catch(() => {});
      queryClient.prefetchQuery({
        queryKey: ['quran-page', p, tid ?? 0],
        queryFn: () => fetchPageVerses(p, tid),
        staleTime: Infinity,
      }).catch(() => {});
    }
  }

  const prefetchAheadRef = useRef(prefetchAhead);

  useLayoutEffect(() => {
    pauseRef.current = hasGoal ? pauseAndSave : NOOP;
    resumeRef.current = hasGoal ? resumeReading : NOOP;
    onPageChangeRef.current = hasGoal ? onPageChange : NOOP;
    setPageReadyRef.current = hasGoal ? setPageReady : NOOP;
    translationIdRef.current = effectiveTranslationId;
    prefetchAheadRef.current = prefetchAhead;
  });

  useEffect(() => {
    if (!hasGoal) return;
    initSession({
      configId: params.configId ?? '',
      categoryId: params.categoryId ?? '',
      mode: params.mode === 'minutes' ? 'minutes' : 'pages',
      target: params.target ?? '',
      targetMin: targetMinNum,
      startPage: startPageNum,
    }).catch(() => {});
    prefetchAheadRef.current(startPageNum);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useFocusEffect(
    useCallback(() => {
      resumeRef.current();
      return () => { pauseRef.current(); };
    }, []),
  );

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') resumeRef.current();
      else pauseRef.current();
    });
    return () => sub.remove();
  }, []);


  const getItemLayout = useCallback(
    (_: unknown, index: number) => ({ length: width, offset: width * index, index }),
    [width],
  );

  const onViewableItemsChanged = useCallback(({ viewableItems }: { viewableItems: ListViewToken[] }) => {
    if (viewableItems.length === 0) return;
    // Data is ordered RTL [604..1], so page = TOTAL - index
    const newPage = TOTAL_QURAN_PAGES - (viewableItems[0].index ?? 0);
    const prev = currentPageRef.current;
    if (newPage !== prev) {
      onPageChangeRef.current(prev, newPage);
      currentPageRef.current = newPage;
      setPageReadyRef.current(!heldRef.current && (readyPagesRef.current.get(newPage) ?? false));
      setCurrentPage(newPage);
      saveLastPage(newPage);
      prefetchAheadRef.current(newPage);
    }
  }, []);

  function handleSubmit() {
    const s = pauseReading();
    if (!s) return;
    logSession(s, {
      onSuccess: () => {
        submittedRef.current = true;
        clearSession()
          .catch(() => {})
          .finally(() => router.back());
      },
      // Keep the session so nothing read is lost; the user can try again.
      onError: (e) => {
        resumeReading();
        alertLogNotSaved(e);
      },
    });
  }

  function logListened() {
    addCountedPages(unlogged);
    setListened([]);
    setAudioOpen(false);
    handleSubmit();
  }

  // Leaving with pages that were listened to and not logged: asked once, never logged unasked.
  usePreventRemove(countsPages && unlogged.length > 0, ({ repeat }) => {
    Alert.alert(
      t('quranReader.leaveListenedTitle'),
      t('quranReader.leaveListenedBody', { count: unlogged.length }),
      [
        {
          text: t('quranReader.notNow'),
          style: 'cancel',
          onPress: () => {
            setListened([]);
            repeat();
          },
        },
        {
          text: t('quranReader.logListened'),
          onPress: () => {
            addCountedPages(unlogged);
            setListened([]);
            repeat();
          },
        },
      ],
    );
  });

  function turnPage() {
    const next = currentPageRef.current + 1;
    if (next > TOTAL_QURAN_PAGES) return false;
    listRef.current?.scrollToIndex({ index: TOTAL_QURAN_PAGES - next, animated: true });
    return true;
  }

  function handleKeepReading() {
    const s = pauseReading();
    if (s) logSession(s, { onError: alertLogNotSaved });
    resumeReading();
    markPrompted();
  }

  // The ayahs of the page being read: of its first surah, when a page holds more than one.
  function practisePage() {
    const verses =
      queryClient.getQueryData<QuranVerse[]>(['quran-page', currentPage, effectiveTranslationId ?? 0]) ?? [];
    const surah = Number(verses[0]?.verse_key.split(':')[0]) || chapterOfPage(chapters, currentPage)?.id;
    if (!surah) return;
    const whole = chapters?.find((chapter) => chapter.id === surah)?.verses_count ?? 1;
    const ayahs = verses.filter((verse) => verse.verse_key.startsWith(`${surah}:`)).map((verse) => verse.verse_number);
    setAudioOpen(false);
    router.push({
      pathname: '/(screens)/memorize-practice',
      params: {
        surah: String(surah),
        from: String(ayahs.length ? Math.min(...ayahs) : 1),
        to: String(ayahs.length ? Math.max(...ayahs) : whole),
      },
    });
  }

  function handleBack() {
    router.back();
  }

  const renderItem = useCallback(
    (info: { item: number }) => (
      <View style={[styles.page, { width }]}>
        <QuranPageView
          pageNumber={info.item}
          chapters={chapters}
          translationId={effectiveTranslationId}
          theme={theme}
          textScale={textScale}
          recitedKey={info.item === currentPage ? recited.verseKey : null}
          onReadyChange={handleReadyChange}
        />
      </View>
    ),
    [width, chapters, effectiveTranslationId, theme, textScale, handleReadyChange, currentPage, recited.verseKey],
  );

  const keyExtractor = useCallback((n: number) => String(n), []);

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <Stack.Screen options={{ headerShown: false }} />

      <ProgressHeader
        mode={params.mode ?? 'pages'}
        showProgress={hasGoal}
        pagesRead={pagesShown}
        liveSeconds={liveSeconds}
        targetMin={targetMinNum}
        paperMode={paperMode}
        showTranslation={showTranslation}
        hasTranslationSupport={hasTranslationSupport}
        onBack={handleBack}
        onTogglePaper={() => updatePrefs({ paperMode: paperMode === 'light' ? 'dark' : 'light' })}
        onToggleTranslation={() => updatePrefs({ showTranslation: !showTranslation })}
        onChangeTextSize={() =>
          updatePrefs({ textScale: TEXT_SCALES[(TEXT_SCALES.indexOf(textScale) + 1) % TEXT_SCALES.length] })
        }
      />
      <View style={styles.positionRow}>
        <ThemedText style={styles.position} numberOfLines={1}>
          {[
            chapterOfPage(chapters, currentPage)?.name_simple,
            t('quranReader.juz', { juz: juzOfPage(currentPage) }),
            t('quranReader.pageIndicator', { page: currentPage }),
          ]
            .filter(Boolean)
            .join(' · ')}
        </ThemedText>
        <Pressable
          onPress={() => setBookmarks(toggleBookmark(bookmarks, currentPage))}
          hitSlop={10}
          accessibilityRole="switch"
          accessibilityState={{ checked: isBookmarked }}
          accessibilityLabel={t('quranReader.bookmarkLabel')}
        >
          <Ionicons
            name={isBookmarked ? 'bookmark' : 'bookmark-outline'}
            size={16}
            color={isBookmarked ? Palette.accent : Palette.base400}
          />
        </Pressable>
        <Pressable
          onPress={practisePage}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel={t('quranReader.practiseLabel')}
        >
          <Ionicons name="headset-outline" size={16} color={Palette.base400} />
        </Pressable>
        {AUDIO_AVAILABLE ? (
          <Pressable
            onPress={() => setAudioOpen(!audioOpen)}
            hitSlop={10}
            accessibilityRole="switch"
            accessibilityState={{ checked: audioOpen }}
            accessibilityLabel={t('quranReader.listenLabel')}
          >
            <Ionicons
              name={audioOpen ? 'volume-high' : 'volume-high-outline'}
              size={16}
              color={audioOpen ? Palette.primaryShade3 : Palette.base400}
            />
          </Pressable>
        ) : null}
      </View>

      <FlatList
        ref={listRef}
        style={styles.flatList}
        data={ALL_PAGES_RTL}
        renderItem={renderItem}
        keyExtractor={keyExtractor}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        getItemLayout={getItemLayout}
        initialScrollIndex={TOTAL_QURAN_PAGES - startPageNum}
        onViewableItemsChanged={onViewableItemsChanged}
        viewabilityConfig={VIEWABILITY_CONFIG}
        windowSize={3}
        initialNumToRender={3}
        maxToRenderPerBatch={3}
        removeClippedSubviews
      />

      {audioOpen && !askListened && !showPrompt ? (
        <ReaderAudio
          page={currentPage}
          translationId={effectiveTranslationId}
          onState={setRecited}
          onPageListened={(page) => setListened((pages) => (pages.includes(page) ? pages : [...pages, page]))}
          onTurnPage={turnPage}
          onClose={() => setAudioOpen(false)}
        />
      ) : null}

      {askListened && (
        <TargetMetPrompt
          mode="pages"
          pagesRead={pagesShown}
          liveSeconds={liveSeconds}
          onSubmit={logListened}
          onKeepReading={() => setListenAsked(true)}
          isLogging={isLogging}
          listened
        />
      )}

      {showPrompt && (
        <TargetMetPrompt
          mode={params.mode ?? 'pages'}
          pagesRead={pagesRead}
          liveSeconds={liveSeconds}
          onSubmit={handleSubmit}
          onKeepReading={handleKeepReading}
          isLogging={isLogging}
        />
      )}

      {hasGoal && !session && (
        <View style={styles.initOverlay} pointerEvents="none">
          <ActivityIndicator color={Palette.primary} />
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Palette.background,
  },
  positionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    paddingBottom: Spacing.xs,
  },
  position: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.xs,
    color: Palette.base400,
    flexShrink: 1,
  },

  // Header
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    gap: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Palette.primaryShade1,
  },
  headerBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressArea: {
    flex: 1,
    gap: 6,
  },
  progressLabel: {
    fontFamily: Fonts.medium,
    fontSize: FontSizes.xs,
    color: Palette.base400,
  },

  flatList: {
    flex: 1,
  },

  // Page
  page: {
    flex: 1,
  },
  pageScroll: {
    flex: 1,
  },
  pageContent: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.lg,
    gap: Spacing.sm,
  },
  pageContentMushaf: {
    paddingVertical: Spacing.sm,
    gap: 0,
  },
  pageCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.md,
  },
  pageNumber: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.xs,
    textAlign: 'center',
    marginTop: Spacing.md,
    marginBottom: Spacing.sm,
  },

  pageNumberMushaf: {
    marginTop: Spacing.xs,
    marginBottom: 0,
  },

  // Surah banner
  surahBanner: {
    alignItems: 'center',
    gap: Spacing.sm,
    paddingVertical: Spacing.md,
  },
  surahBannerCompact: {
    gap: 0,
    paddingVertical: Spacing.xs,
  },
  bismillahCompact: {
    lineHeight: 48,
  },
  bismillah: {
    fontFamily: 'AmiriQuran',
    fontSize: 27,
    lineHeight: 60,
    alignSelf: 'stretch',
    textAlign: 'center',
    writingDirection: 'rtl',
  },

  // Blob text (no-translation mode)
  verseText: {
    fontFamily: 'AmiriQuran',
    fontSize: 25,
    lineHeight: 56,
    textAlign: 'justify',
    writingDirection: 'rtl',
  },

  mushafVerse: {
    fontSize: 25,
    lineHeight: 50,
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  mushafLine: {
    textAlign: 'center',
    writingDirection: 'rtl',
  },

  // Verse card (translation mode)
  recited: { backgroundColor: RECITED },
  verseCard: {
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  verseRefBadge: {
    alignSelf: 'flex-end',
    borderRadius: BorderRadius.full,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
  },
  verseRefText: {
    fontFamily: Fonts.medium,
    fontSize: FontSizes.xs,
  },
  arabicText: {
    fontFamily: 'AmiriQuran',
    fontSize: 22,
    lineHeight: 62,
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  verseDivider: {
    height: 1,
  },
  translationText: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.sm,
    lineHeight: 21,
  },

  // Error/retry
  errorText: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.md,
    color: Palette.base400,
  },
  retryBtn: {
    backgroundColor: Palette.primary,
    borderRadius: BorderRadius.full,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.lg,
  },
  retryLabel: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.sm,
    color: Palette.white,
  },

  // Target met prompt
  promptOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0,0,0,0.75)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.lg,
  },
  promptCard: {
    backgroundColor: Palette.primaryShade1,
    borderRadius: BorderRadius.xl,
    padding: Spacing.xl,
    alignItems: 'center',
    gap: Spacing.md,
    width: '100%',
  },
  promptTitle: {
    fontFamily: Fonts.bold,
    fontSize: FontSizes.xl,
    color: Palette.white,
    textAlign: 'center',
  },
  promptSubtitle: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.md,
    color: Palette.base400,
    textAlign: 'center',
  },
  promptActions: {
    width: '100%',
    gap: Spacing.sm,
    marginTop: Spacing.sm,
  },

  // Init overlay
  initOverlay: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
