import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import Svg, { Circle } from 'react-native-svg';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { Image } from 'expo-image';
import { Stack, useFocusEffect, useRouter } from 'expo-router';

import { Ionicons } from '@expo/vector-icons';

import { BottomSheet } from '@/components/bottom-sheet';
import { Skeleton } from '@/components/motion';
import { ProgressBar } from '@/components/progress-bar';
import { ThemedButton } from '@/components/themed-button';
import { ThemedText } from '@/components/themed-text';
import { BorderRadius, Fonts, FontSizes, Palette, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/auth';
import { useLibraryBooks, useLibraryCategories } from '@/hooks/use-library';
import { useProfile } from '@/hooks/use-profile';
import { getApiError } from '@/lib/api-error';
import {
  cancelDownload,
  downloadBook,
  type DownloadedBook,
  formatBytes,
  loadDownloads,
  removeDownload,
  useBookDownloads,
} from '@/lib/book-downloads';
import { useServerReachable } from '@/lib/connection';
import { BOOK_LANGUAGES, defaultBookLanguage } from '@/lib/library';
import { type BookInfo, loadReadingList, noteBook, type ReadingEntry, readPercent } from '@/lib/reading-list';
import { flipInRtl } from '@/lib/rtl';
import type { LibraryBook } from '@/types/library';

function Chip({ label, active, onPress }: Readonly<{ label: string; active: boolean; onPress: () => void }>) {
  return (
    <Pressable
      style={[styles.chip, active && styles.chipActive]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
    >
      <ThemedText style={[styles.chipText, active && styles.chipTextActive]}>{label}</ThemedText>
    </Pressable>
  );
}

const RING = 26;
const RING_STROKE = 2.5;
const RING_LENGTH = Math.PI * (RING - RING_STROKE);

type DownloadState = 'none' | 'running' | 'saved';

function DownloadButton({
  state,
  fraction,
  title,
  onPress,
}: Readonly<{ state: DownloadState; fraction: number; title: string; onPress: () => void }>) {
  const { t } = useTranslation();
  const labels: Record<DownloadState, string> = {
    none: t('library.downloadBook', { title }),
    running: t('library.stopDownload', { title }),
    saved: t('library.downloadedBook', { title }),
  };
  return (
    <Pressable
      style={[styles.download, state === 'saved' && styles.downloadSaved]}
      hitSlop={8}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={labels[state]}
    >
      {state === 'none' ? <Ionicons name="arrow-down" size={18} color={Palette.white} /> : null}
      {state === 'saved' ? <Ionicons name="checkmark" size={18} color={Palette.background} /> : null}
      {state === 'running' ? (
        <>
          <Svg width={RING} height={RING} style={styles.ring}>
            <Circle
              cx={RING / 2}
              cy={RING / 2}
              r={(RING - RING_STROKE) / 2}
              stroke={Palette.base700}
              strokeWidth={RING_STROKE}
              fill="none"
            />
            <Circle
              cx={RING / 2}
              cy={RING / 2}
              r={(RING - RING_STROKE) / 2}
              stroke={Palette.primaryShade3}
              strokeWidth={RING_STROKE}
              strokeLinecap="round"
              fill="none"
              strokeDasharray={RING_LENGTH}
              // No total size from the server: show a fixed quarter rather than an empty ring.
              strokeDashoffset={RING_LENGTH * (1 - (fraction < 0 ? 0.25 : Math.max(0.04, fraction)))}
              transform={`rotate(-90 ${RING / 2} ${RING / 2})`}
            />
          </Svg>
          <View style={styles.stop} />
        </>
      ) : null}
    </Pressable>
  );
}

function BookCard({
  book,
  onPress,
  download,
  fraction,
  onDownloadPress,
}: Readonly<{
  book: LibraryBook;
  onPress: () => void;
  download: DownloadState;
  fraction: number;
  onDownloadPress: () => void;
}>) {
  return (
    <View style={styles.card}>
      <Pressable style={({ pressed }) => [styles.cardBody, pressed && styles.cardPressed]} onPress={onPress} accessibilityRole="button">
        {book.cover ? (
          <Image source={{ uri: book.cover }} style={styles.cover} contentFit="cover" transition={150} />
        ) : (
          <View style={[styles.cover, styles.coverEmpty]}>
            <Ionicons name="book-outline" size={28} color={Palette.base500} />
            <ThemedText style={styles.coverEmptyTitle} numberOfLines={4}>{book.title}</ThemedText>
          </View>
        )}
        <ThemedText style={styles.cardTitle} numberOfLines={2}>{book.title}</ThemedText>
        {book.authors.length > 0 || book.pdf.size ? (
          <ThemedText style={styles.cardAuthor} numberOfLines={1}>
            {[book.authors.join(', '), download === 'saved' ? null : book.pdf.size].filter(Boolean).join(' · ')}
          </ThemedText>
        ) : null}
      </Pressable>
      <View style={styles.downloadSlot} pointerEvents="box-none">
        <DownloadButton state={download} fraction={fraction} title={book.title} onPress={onDownloadPress} />
      </View>
    </View>
  );
}

function DownloadedRow({
  book,
  onRead,
  onRemove,
}: Readonly<{ book: DownloadedBook; onRead: () => void; onRemove: () => void }>) {
  const { t, i18n } = useTranslation();
  return (
    <View style={styles.savedRow}>
      <Pressable style={({ pressed }) => [styles.savedBook, pressed && styles.cardPressed]} onPress={onRead} accessibilityRole="button">
        {book.cover ? (
          <Image source={{ uri: book.cover }} style={styles.readingCover} contentFit="cover" />
        ) : (
          <View style={[styles.readingCover, styles.coverEmpty]}>
            <Ionicons name="book-outline" size={20} color={Palette.base500} />
          </View>
        )}
        <View style={styles.readingText}>
          <ThemedText style={styles.readingTitle} numberOfLines={2}>{book.title}</ThemedText>
          <ThemedText style={styles.cardAuthor}>{formatBytes(book.bytes, i18n.language)}</ThemedText>
        </View>
      </Pressable>
      <Pressable
        hitSlop={10}
        onPress={onRemove}
        accessibilityRole="button"
        accessibilityLabel={t('library.removeDownloadOf', { title: book.title })}
      >
        <Ionicons name="trash-outline" size={20} color={Palette.base400} />
      </Pressable>
    </View>
  );
}

function ReadingCard({ entry, onPress }: Readonly<{ entry: ReadingEntry; onPress: () => void }>) {
  const { t } = useTranslation();
  return (
    <Pressable style={({ pressed }) => [styles.reading, pressed && styles.cardPressed]} onPress={onPress} accessibilityRole="button">
      {entry.cover ? (
        <Image source={{ uri: entry.cover }} style={styles.readingCover} contentFit="cover" />
      ) : (
        <View style={[styles.readingCover, styles.coverEmpty]}>
          <Ionicons name="book-outline" size={20} color={Palette.base500} />
        </View>
      )}
      <View style={styles.readingText}>
        <ThemedText style={styles.readingTitle} numberOfLines={2}>{entry.title}</ThemedText>
        <ProgressBar progress={readPercent(entry.fraction)} height={4} fillColor={Palette.primaryShade3} />
        <ThemedText style={styles.cardAuthor}>
          {entry.page && entry.pages
            ? t('library.readPage', { page: entry.page, pages: entry.pages })
            : t('library.readSoFar', { pct: readPercent(entry.fraction) })}
        </ThemedText>
      </View>
    </Pressable>
  );
}

type BookFilter = { lang: string | null; categoryId: number | null; categoryTitle: string };

const NO_FILTER: BookFilter = { lang: null, categoryId: null, categoryTitle: '' };
const filterKey = (userId: string) => `library-filter:${userId}`;

async function loadBookFilter(userId: string): Promise<BookFilter> {
  try {
    const raw = await AsyncStorage.getItem(filterKey(userId));
    const saved = raw ? (JSON.parse(raw) as Partial<BookFilter> | null) : null;
    if (!saved) return NO_FILTER;
    return {
      lang: BOOK_LANGUAGES.some((l) => l.code === saved.lang) ? (saved.lang as string) : null,
      categoryId: typeof saved.categoryId === 'number' ? saved.categoryId : null,
      categoryTitle: typeof saved.categoryTitle === 'string' ? saved.categoryTitle : '',
    };
  } catch {
    return NO_FILTER;
  }
}

export default function LibraryScreen() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const { data: profile } = useProfile();
  const defaultLang = defaultBookLanguage(profile?.language ?? i18n.language);
  const [filter, setFilter] = useState<BookFilter>(NO_FILTER);
  const [filterOpen, setFilterOpen] = useState(false);
  const lang = filter.lang ?? defaultLang;
  const categoryId = filter.categoryId;
  const filtersApplied = (lang === defaultLang ? 0 : 1) + (categoryId === null ? 0 : 1);
  const categories = useLibraryCategories(lang);
  const books = useLibraryBooks(lang, categoryId);
  const { user } = useAuth();
  const userId = user?.id;
  const [reading, setReading] = useState<ReadingEntry[]>([]);

  useEffect(() => {
    if (!userId) return;
    let left = false;
    loadBookFilter(userId).then((saved) => !left && setFilter(saved));
    return () => {
      left = true;
    };
  }, [userId]);

  function applyFilter(next: BookFilter) {
    setFilter(next);
    if (userId) AsyncStorage.setItem(filterKey(userId), JSON.stringify(next)).catch(() => {});
  }
  const { books: downloads, progress } = useBookDownloads();
  const reachable = useServerReachable();
  const [managing, setManaging] = useState<DownloadedBook | null>(null);
  const [listOpen, setListOpen] = useState(false);

  useEffect(() => {
    if (userId) loadDownloads(userId);
  }, [userId]);

  useFocusEffect(
    useCallback(() => {
      let left = false;
      if (userId) loadReadingList(userId).then((list) => !left && setReading(list));
      return () => {
        left = true;
      };
    }, [userId]),
  );

  const onScroll = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      const { layoutMeasurement, contentOffset, contentSize } = e.nativeEvent;
      const nearBottom = layoutMeasurement.height + contentOffset.y >= contentSize.height - 400;
      // After a failed page the user asks again with the button, not by scrolling.
      if (nearBottom && books.hasNextPage && !books.isFetchingNextPage && !books.isFetchNextPageError) {
        books.fetchNextPage();
      }
    },
    [books],
  );

  const languageName = BOOK_LANGUAGES.find((l) => l.code === lang)?.name ?? lang;
  const topicName = categoryId === null ? t('library.allTopics') : filter.categoryTitle;

  function read(book: BookInfo) {
    noteBook(book);
    router.push({ pathname: '/(screens)/library-reader', params: { url: book.url } });
  }

  function infoOf(book: LibraryBook): BookInfo {
    return {
      url: book.pdf.url,
      title: book.title,
      author: book.authors.join(', '),
      size: book.pdf.size ?? '',
      sourceUrl: book.source_url,
      cover: book.cover ?? '',
    };
  }

  function downloadStateOf(url: string): DownloadState {
    if (downloads.some((b) => b.url === url)) return 'saved';
    return url in progress ? 'running' : 'none';
  }

  async function onDownloadPress(book: LibraryBook) {
    const url = book.pdf.url;
    const saved = downloads.find((b) => b.url === url);
    if (saved) {
      setManaging(saved);
      return;
    }
    if (url in progress) {
      cancelDownload(url);
      return;
    }
    const result = await downloadBook(infoOf(book));
    if (result === 'no-space') Alert.alert(t('library.title'), t('library.downloadNoSpace'));
    if (result === 'failed') Alert.alert(t('library.title'), t('library.downloadFailed'));
  }

  const downloadedBytes = downloads.reduce((sum, b) => sum + b.bytes, 0);

  const list = books.data ?? [];

  return (
    <>
      <Stack.Screen options={{ title: t('library.title') }} />
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        onScroll={onScroll}
        scrollEventThrottle={200}
      >
        <ThemedText style={styles.intro}>{t('library.intro')}</ThemedText>

        {reading.length > 0 ? (
          <View style={styles.readingSection}>
            <ThemedText style={styles.readingHeading}>{t('library.continueReading')}</ThemedText>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
              {reading.map((entry) => (
                <ReadingCard key={entry.url} entry={entry} onPress={() => read(entry)} />
              ))}
            </ScrollView>
          </View>
        ) : null}

        {downloads.length > 0 ? (
          <Pressable
            style={({ pressed }) => [styles.downloadedLine, pressed && styles.cardPressed]}
            onPress={() => setListOpen(true)}
            accessibilityRole="button"
          >
            <Ionicons name="arrow-down" size={18} color={Palette.primaryShade3} />
            <ThemedText style={styles.downloadedLabel}>{t('library.downloaded')}</ThemedText>
            <ThemedText style={styles.cardAuthor}>
              {t('library.downloadedSummary', { count: downloads.length, size: formatBytes(downloadedBytes, i18n.language) })}
            </ThemedText>
            <Ionicons name="chevron-forward" size={16} color={Palette.base400} style={flipInRtl} />
          </Pressable>
        ) : null}

        {!reachable && downloads.length > 0 ? (
          <View style={styles.offline}>
            <Ionicons name="cloud-offline-outline" size={18} color={Palette.base400} />
            <ThemedText style={styles.offlineText}>{t('library.offlineNotice')}</ThemedText>
          </View>
        ) : null}

        <View style={styles.filterRow}>
          <ThemedText style={styles.filterSummary} numberOfLines={1}>
            {[languageName, topicName].filter(Boolean).join(' · ')}
          </ThemedText>
          <Pressable
            style={({ pressed }) => [styles.filterButton, pressed && styles.cardPressed]}
            hitSlop={8}
            onPress={() => setFilterOpen(true)}
            accessibilityRole="button"
            accessibilityLabel={
              filtersApplied > 0 ? t('library.filterApplied', { count: filtersApplied }) : t('library.filter')
            }
          >
            <Ionicons name="options-outline" size={20} color={Palette.white} />
            {filtersApplied > 0 ? (
              <View style={styles.filterBadge}>
                <ThemedText style={styles.filterBadgeText}>{filtersApplied}</ThemedText>
              </View>
            ) : null}
          </Pressable>
        </View>

        {books.isPending ? (
          <View style={styles.grid}>
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} width="47%" height={230} radius={BorderRadius.lg} />
            ))}
          </View>
        ) : null}

        {books.isError && list.length === 0 ? (
          <View style={styles.message}>
            <ThemedText style={styles.messageText}>{t(getApiError(books.error) as never)}</ThemedText>
            <ThemedButton label={t('common.retry')} variant="secondary" onPress={() => books.refetch()} />
          </View>
        ) : null}

        {!books.isPending && !books.isError && list.length === 0 ? (
          <ThemedText style={styles.messageText}>{t('library.empty')}</ThemedText>
        ) : null}

        <View style={styles.grid}>
          {list.map((book) => (
            <BookCard
              key={book.id}
              book={book}
              onPress={() => read(infoOf(book))}
              download={downloadStateOf(book.pdf.url)}
              fraction={progress[book.pdf.url] ?? 0}
              onDownloadPress={() => onDownloadPress(book)}
            />
          ))}
        </View>

        {books.isFetchingNextPage ? <ActivityIndicator color={Palette.primary} /> : null}

        {books.isFetchNextPageError && !books.isFetchingNextPage ? (
          <View style={styles.message}>
            <ThemedText style={styles.messageText}>{t(getApiError(books.error) as never)}</ThemedText>
            <ThemedButton label={t('common.retry')} variant="secondary" onPress={() => books.fetchNextPage()} />
          </View>
        ) : null}

        <ThemedText style={styles.credit}>{t('library.credit')}</ThemedText>
      </ScrollView>

      <BottomSheet visible={filterOpen} onClose={() => setFilterOpen(false)} title={t('library.filter')} maxHeight="80%">
        <ScrollView contentContainerStyle={styles.sheet} showsVerticalScrollIndicator={false}>
          <ThemedText style={styles.readingHeading}>{t('library.filterLanguage')}</ThemedText>
          <View style={styles.chipWrap}>
            {BOOK_LANGUAGES.map((l) => (
              <Chip
                key={l.code}
                label={l.name}
                active={lang === l.code}
                onPress={() => applyFilter({ lang: l.code, categoryId: null, categoryTitle: '' })}
              />
            ))}
          </View>
          {(categories.data?.length ?? 0) > 0 ? (
            <>
              <ThemedText style={styles.readingHeading}>{t('library.filterTopic')}</ThemedText>
              <View style={styles.chipWrap}>
                <Chip
                  label={t('library.allTopics')}
                  active={categoryId === null}
                  onPress={() => applyFilter({ ...filter, categoryId: null, categoryTitle: '' })}
                />
                {categories.data?.map((c) => (
                  <Chip
                    key={c.id}
                    label={c.title}
                    active={categoryId === c.id}
                    onPress={() => applyFilter({ ...filter, categoryId: c.id, categoryTitle: c.title })}
                  />
                ))}
              </View>
            </>
          ) : null}
          {filtersApplied > 0 ? (
            <ThemedButton label={t('library.clearFilters')} variant="secondary" onPress={() => applyFilter(NO_FILTER)} />
          ) : null}
          <ThemedButton label={t('library.showBooks')} onPress={() => setFilterOpen(false)} />
        </ScrollView>
      </BottomSheet>

      <BottomSheet
        visible={listOpen && downloads.length > 0}
        onClose={() => setListOpen(false)}
        title={t('library.downloaded')}
        maxHeight="75%"
      >
        <ScrollView contentContainerStyle={styles.sheet} showsVerticalScrollIndicator={false}>
          {downloads.map((book) => (
            <DownloadedRow
              key={book.url}
              book={book}
              onRead={() => {
                setListOpen(false);
                read(book);
              }}
              onRemove={() =>
                Alert.alert(t('library.removeAskTitle'), `${book.title}\n\n${t('library.removeAsk')}`, [
                  { text: t('common.cancel'), style: 'cancel' },
                  { text: t('library.removeDownload'), style: 'destructive', onPress: () => removeDownload(book.url) },
                ])
              }
            />
          ))}
        </ScrollView>
      </BottomSheet>

      <BottomSheet visible={!!managing} onClose={() => setManaging(null)} title={managing?.title}>
        {managing ? (
          <View style={styles.sheet}>
            <ThemedText style={styles.sheetText}>
              {t('library.removeHint', { size: formatBytes(managing.bytes, i18n.language) })}
            </ThemedText>
            <ThemedButton
              label={t('library.read')}
              onPress={() => {
                setManaging(null);
                read(managing);
              }}
            />
            <ThemedButton
              label={t('library.removeDownload')}
              variant="secondary"
              onPress={() => {
                removeDownload(managing.url);
                setManaging(null);
              }}
            />
          </View>
        ) : null}
      </BottomSheet>
    </>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.xl,
    gap: Spacing.md,
  },
  intro: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.sm,
    lineHeight: 20,
    color: Palette.base400,
  },
  readingSection: {
    gap: Spacing.sm,
  },
  readingHeading: {
    fontFamily: Fonts.medium,
    fontSize: FontSizes.sm,
    color: Palette.base300,
  },
  reading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    width: 250,
    padding: Spacing.sm,
    borderRadius: BorderRadius.lg,
    backgroundColor: Palette.primaryShade1,
  },
  readingCover: {
    width: 48,
    height: 64,
    borderRadius: BorderRadius.sm,
  },
  readingText: {
    flex: 1,
    gap: Spacing.xs,
  },
  readingTitle: {
    fontFamily: Fonts.medium,
    fontSize: FontSizes.sm,
    lineHeight: 18,
    color: Palette.white,
  },
  chipRow: {
    gap: Spacing.sm,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  filterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  filterSummary: {
    flex: 1,
    fontFamily: Fonts.medium,
    fontSize: FontSizes.sm,
    color: Palette.base300,
  },
  filterButton: {
    width: 40,
    height: 40,
    borderRadius: BorderRadius.full,
    backgroundColor: Palette.primaryShade1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterBadge: {
    position: 'absolute',
    top: -2,
    right: -2,
    minWidth: 18,
    height: 18,
    borderRadius: BorderRadius.full,
    backgroundColor: Palette.primaryShade3,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  filterBadgeText: {
    fontFamily: Fonts.bold,
    fontSize: 11,
    lineHeight: 14,
    color: Palette.background,
  },
  chip: {
    borderRadius: BorderRadius.full,
    borderWidth: 1,
    borderColor: Palette.primaryShade1,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs + 2,
  },
  chipActive: {
    backgroundColor: Palette.primaryShade3,
    borderColor: Palette.primaryShade3,
  },
  chipText: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.xs,
    color: Palette.base400,
  },
  chipTextActive: {
    fontFamily: Fonts.semiBold,
    color: Palette.background,
  },
  message: {
    alignItems: 'center',
    gap: Spacing.md,
    marginTop: Spacing.lg,
  },
  messageText: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.sm,
    color: Palette.base400,
    textAlign: 'center',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: Spacing.lg,
  },
  card: {
    width: '47.5%',
  },
  cardBody: {
    gap: Spacing.xs,
  },
  downloadSlot: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    aspectRatio: 0.7,
    alignItems: 'flex-end',
    justifyContent: 'flex-end',
    padding: Spacing.sm,
  },
  download: {
    width: 34,
    height: 34,
    borderRadius: BorderRadius.full,
    backgroundColor: 'rgba(18, 26, 26, 0.88)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  downloadSaved: {
    backgroundColor: Palette.primaryShade3,
  },
  ring: {
    position: 'absolute',
  },
  stop: {
    width: 8,
    height: 8,
    borderRadius: 2,
    backgroundColor: Palette.white,
  },
  downloadedLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm + 4,
    borderRadius: BorderRadius.lg,
    backgroundColor: Palette.primaryShade1,
  },
  downloadedLabel: {
    flex: 1,
    fontFamily: Fonts.medium,
    fontSize: FontSizes.sm,
    color: Palette.white,
  },
  savedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  savedBook: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  offline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    padding: Spacing.sm + 2,
    borderRadius: BorderRadius.md,
    backgroundColor: Palette.primaryShade1,
  },
  offlineText: {
    flex: 1,
    fontFamily: Fonts.regular,
    fontSize: FontSizes.xs,
    color: Palette.base400,
  },
  sheet: {
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.lg,
  },
  sheetText: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.sm,
    lineHeight: 20,
    color: Palette.base400,
  },
  cardPressed: {
    opacity: 0.7,
  },
  cover: {
    width: '100%',
    aspectRatio: 0.7,
    borderRadius: BorderRadius.md,
    backgroundColor: Palette.primaryShade1,
  },
  coverEmpty: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.sm,
    gap: Spacing.sm,
  },
  coverEmptyTitle: {
    fontFamily: Fonts.medium,
    fontSize: FontSizes.xs,
    color: Palette.base400,
    textAlign: 'center',
  },
  cardTitle: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.sm,
    lineHeight: 19,
    color: Palette.white,
  },
  cardAuthor: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.xs,
    color: Palette.base400,
  },
  credit: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.xs,
    color: Palette.base500,
    textAlign: 'center',
    marginTop: Spacing.sm,
  },
});
