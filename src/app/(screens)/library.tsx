import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useTranslation } from 'react-i18next';

import { Image } from 'expo-image';
import { Stack, useFocusEffect, useRouter } from 'expo-router';

import { Ionicons } from '@expo/vector-icons';

import { Skeleton } from '@/components/motion';
import { ProgressBar } from '@/components/progress-bar';
import { ThemedButton } from '@/components/themed-button';
import { ThemedText } from '@/components/themed-text';
import { BorderRadius, Fonts, FontSizes, Palette, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/auth';
import { useLibraryBooks, useLibraryCategories } from '@/hooks/use-library';
import { getApiError } from '@/lib/api-error';
import { BOOK_LANGUAGES, defaultBookLanguage } from '@/lib/library';
import { type BookInfo, loadReadingList, noteBook, type ReadingEntry, readPercent } from '@/lib/reading-list';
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

function BookCard({ book, onPress }: Readonly<{ book: LibraryBook; onPress: () => void }>) {
  return (
    <Pressable style={({ pressed }) => [styles.card, pressed && styles.cardPressed]} onPress={onPress} accessibilityRole="button">
      {book.cover ? (
        <Image source={{ uri: book.cover }} style={styles.cover} contentFit="cover" transition={150} />
      ) : (
        <View style={[styles.cover, styles.coverEmpty]}>
          <Ionicons name="book-outline" size={28} color={Palette.base500} />
          <ThemedText style={styles.coverEmptyTitle} numberOfLines={4}>{book.title}</ThemedText>
        </View>
      )}
      <ThemedText style={styles.cardTitle} numberOfLines={2}>{book.title}</ThemedText>
      {book.authors.length > 0 ? (
        <ThemedText style={styles.cardAuthor} numberOfLines={1}>{book.authors.join(', ')}</ThemedText>
      ) : null}
    </Pressable>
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
        <ThemedText style={styles.cardAuthor}>{t('library.readSoFar', { pct: readPercent(entry.fraction) })}</ThemedText>
      </View>
    </Pressable>
  );
}

export default function LibraryScreen() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const [lang, setLang] = useState(() => defaultBookLanguage(i18n.language));
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const categories = useLibraryCategories(lang);
  const books = useLibraryBooks(lang, categoryId);
  const { user } = useAuth();
  const userId = user?.id;
  const [reading, setReading] = useState<ReadingEntry[]>([]);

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

  function chooseLanguage(code: string) {
    setLang(code);
    setCategoryId(null);
  }

  function read(book: BookInfo) {
    noteBook(book);
    router.push({ pathname: '/(screens)/library-reader', params: { url: book.url } });
  }

  function open(book: LibraryBook) {
    read({
      url: book.pdf.url,
      title: book.title,
      author: book.authors.join(', '),
      size: book.pdf.size ?? '',
      sourceUrl: book.source_url,
      cover: book.cover ?? '',
    });
  }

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

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
          {BOOK_LANGUAGES.map((l) => (
            <Chip key={l.code} label={l.name} active={lang === l.code} onPress={() => chooseLanguage(l.code)} />
          ))}
        </ScrollView>

        {(categories.data?.length ?? 0) > 0 ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
            <Chip label={t('library.allTopics')} active={categoryId === null} onPress={() => setCategoryId(null)} />
            {categories.data?.map((c) => (
              <Chip key={c.id} label={c.title} active={categoryId === c.id} onPress={() => setCategoryId(c.id)} />
            ))}
          </ScrollView>
        ) : null}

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
            <BookCard key={book.id} book={book} onPress={() => open(book)} />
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
    gap: Spacing.xs,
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
