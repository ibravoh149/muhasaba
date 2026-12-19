import { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  ListRenderItem,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Stack, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';

import { Ionicons } from '@expo/vector-icons';

import { QuranDownloadCard } from '@/components/quran-download-card';
import { ThemedText } from '@/components/themed-text';
import { BorderRadius, Fonts, FontSizes, Palette, Spacing } from '@/constants/theme';
import { useQuranChapters } from '@/hooks/use-quran-chapters';
import { type QuranChapter, TOTAL_QURAN_PAGES } from '@/lib/quran-api';
import { chapterOfPage, foldArabic, JUZ_COUNT, juzStartPage, readBookmarks, readLastPage } from '@/lib/quran-reader-prefs';
import { flipInRtl } from '@/lib/rtl';

type Params = {
  configId: string;
  categoryId: string;
  mode: string;
  target: string;
  targetMin: string;
};

function SurahRow({ chapter, onPress }: Readonly<{ chapter: QuranChapter; onPress: () => void }>) {
  const { t } = useTranslation();
  const place =
    chapter.revelation_place === 'makkah'
      ? t('quranReader.makkah')
      : t('quranReader.madinah');

  return (
    <Pressable style={({ pressed }) => [styles.row, pressed && styles.rowPressed]} onPress={onPress}>
      <View style={styles.chapterBadge}>
        <ThemedText style={styles.chapterNumber}>{chapter.id}</ThemedText>
      </View>
      <View style={styles.chapterInfo}>
        <ThemedText style={styles.chapterName}>{chapter.name_simple}</ThemedText>
        <ThemedText style={styles.chapterMeta}>
          {t('quranReader.verses', { count: chapter.verses_count })} · {place}
        </ThemedText>
      </View>
      <ThemedText style={styles.arabicName}>{chapter.name_arabic}</ThemedText>
    </Pressable>
  );
}

export default function QuranSurahScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const params = useLocalSearchParams<Params>();
  const [query, setQuery] = useState('');
  const { data: chapters, isPending, isError, refetch } = useQuranChapters();

  const filtered = useMemo(() => {
    if (!chapters) return [];
    if (!query.trim()) return chapters;
    const q = query.trim().toLowerCase();
    const arabic = foldArabic(query);
    return chapters.filter(
      (ch) =>
        ch.name_simple.toLowerCase().includes(q) ||
        (arabic.length > 0 && foldArabic(ch.name_arabic).includes(arabic)) ||
        String(ch.id).startsWith(q),
    );
  }, [chapters, query]);

  const [lastPage, setLastPage] = useState<number | null>(null);
  const [bookmarks, setBookmarks] = useState<number[]>([]);
  useFocusEffect(
    useCallback(() => {
      readLastPage().then(setLastPage).catch(() => {});
      readBookmarks().then(setBookmarks).catch(() => {});
    }, []),
  );
  const typedPage = /^\d+$/.test(query.trim()) ? Number(query.trim()) : null;
  const goToPage = typedPage !== null && typedPage >= 1 && typedPage <= TOTAL_QURAN_PAGES ? typedPage : null;

  const openPage = useCallback(
    (page: number) => {
      router.push({
        pathname: '/(screens)/quran-reader',
        params: {
          configId: params.configId,
          categoryId: params.categoryId,
          mode: params.mode,
          target: params.target,
          targetMin: params.targetMin,
          startPage: String(page),
        },
      });
    },
    [router, params],
  );
  const handleSelect = useCallback((chapter: QuranChapter) => openPage(chapter.pages[0]), [openPage]);

  const pageRow = (page: number, title: string) => (
    <Pressable
      key={page}
      style={({ pressed }) => [styles.pageRow, pressed && styles.rowPressed]}
      onPress={() => openPage(page)}
      accessibilityRole="button"
    >
      <Ionicons name="bookmark-outline" size={20} color={Palette.primaryShade3} />
      <View style={styles.chapterInfo}>
        <ThemedText style={styles.chapterName}>{title}</ThemedText>
        <ThemedText style={styles.chapterMeta}>
          {[chapterOfPage(chapters, page)?.name_simple, t('quranReader.pageIndicator', { page })]
            .filter(Boolean)
            .join(' · ')}
        </ThemedText>
      </View>
      <Ionicons name="chevron-forward" size={18} color={Palette.base500} style={flipInRtl} />
    </Pressable>
  );
  const listHeader = query.trim() ? (
    goToPage ? pageRow(goToPage, t('quranReader.goToPage', { page: goToPage })) : undefined
  ) : (
    <>
      {lastPage ? pageRow(lastPage, t('quranReader.continueFromLast')) : null}
      {bookmarks.length > 0 ? (
        <View style={styles.bookmarkCard}>
          <Ionicons name="bookmark" size={18} color={Palette.accent} />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.juzRow}>
            {bookmarks.map((page) => (
              <Pressable
                key={page}
                style={({ pressed }) => [styles.bookmarkChip, pressed && styles.rowPressed]}
                onPress={() => openPage(page)}
                accessibilityRole="button"
                accessibilityLabel={`${t('quranReader.bookmark')}, ${t('quranReader.pageIndicator', { page })}`}
              >
                <ThemedText style={styles.juzLabel}>
                  {[chapterOfPage(chapters, page)?.name_simple, page].filter(Boolean).join(' · ')}
                </ThemedText>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      ) : null}
      <QuranDownloadCard />
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.juzRow}
        style={styles.juzScroll}
      >
        {Array.from({ length: JUZ_COUNT }, (_, i) => i + 1).map((juz) => (
          <Pressable
            key={juz}
            style={({ pressed }) => [styles.juzChip, pressed && styles.rowPressed]}
            onPress={() => openPage(juzStartPage(juz))}
            accessibilityRole="button"
          >
            <ThemedText style={styles.juzLabel}>{t('quranReader.juz', { juz })}</ThemedText>
          </Pressable>
        ))}
      </ScrollView>
    </>
  );

  const renderItem: ListRenderItem<QuranChapter> = useCallback(
    ({ item }) => <SurahRow chapter={item} onPress={() => handleSelect(item)} />,
    [handleSelect],
  );

  const keyExtractor = useCallback((item: QuranChapter) => String(item.id), []);

  const separator = useCallback(() => <View style={styles.divider} />, []);

  return (
    <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
      <Stack.Screen options={{ headerShown: false }} />

      <View style={styles.header}>
        <Pressable style={styles.backBtn} onPress={() => router.back()} hitSlop={8}>
          <Ionicons name="chevron-back" size={22} color={Palette.white} style={flipInRtl} />
        </Pressable>
        <ThemedText style={styles.title}>{t('quranReader.selectSurah')}</ThemedText>
        <View style={styles.backBtn} />
      </View>

      <View style={styles.searchBar}>
        <Ionicons name="search-outline" size={18} color={Palette.base500} />
        <TextInput
          style={styles.searchInput}
          placeholder={t('quranReader.searchPlaceholder')}
          placeholderTextColor={Palette.base500}
          value={query}
          onChangeText={setQuery}
          autoCorrect={false}
          returnKeyType="search"
        />
        {query.length > 0 && (
          <Pressable onPress={() => setQuery('')} hitSlop={8}>
            <Ionicons name="close-circle" size={18} color={Palette.base500} />
          </Pressable>
        )}
      </View>

      {isPending && (
        <View style={styles.center}>
          <ActivityIndicator color={Palette.primary} />
        </View>
      )}

      {isError && (
        <View style={styles.center}>
          <ThemedText style={styles.errorText}>{t('common.error')}</ThemedText>
          <Pressable style={styles.retryBtn} onPress={() => refetch()}>
            <ThemedText style={styles.retryLabel}>{t('common.retry')}</ThemedText>
          </Pressable>
        </View>
      )}

      {!isPending && !isError && (
        <FlatList
          data={filtered}
          renderItem={renderItem}
          keyExtractor={keyExtractor}
          ItemSeparatorComponent={separator}
          ListHeaderComponent={listHeader}
          contentContainerStyle={styles.list}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Palette.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  backBtn: {
    width: 36,
    alignItems: 'center',
  },
  title: {
    flex: 1,
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.md,
    color: Palette.white,
    textAlign: 'center',
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginHorizontal: Spacing.md,
    marginBottom: Spacing.sm,
    backgroundColor: Palette.primaryShade1,
    borderRadius: BorderRadius.lg,
    paddingHorizontal: Spacing.md,
    paddingVertical: 10,
  },
  searchInput: {
    flex: 1,
    fontFamily: Fonts.regular,
    fontSize: FontSizes.md,
    color: Palette.white,
    padding: 0,
  },
  list: {
    paddingHorizontal: Spacing.md,
    paddingBottom: Spacing.xl,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.md,
    gap: Spacing.md,
  },
  rowPressed: {
    opacity: 0.7,
  },
  juzScroll: {
    marginBottom: Spacing.sm,
  },
  juzRow: {
    gap: Spacing.sm,
  },
  juzChip: {
    backgroundColor: Palette.primaryShade1,
    borderRadius: BorderRadius.full,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  juzLabel: {
    fontFamily: Fonts.medium,
    fontSize: FontSizes.sm,
    color: Palette.white,
  },
  bookmarkCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    backgroundColor: Palette.primaryShade1,
    borderRadius: BorderRadius.lg,
    paddingVertical: Spacing.sm,
    paddingStart: Spacing.md,
    marginBottom: Spacing.md,
    overflow: 'hidden',
  },
  bookmarkChip: {
    backgroundColor: Palette.background,
    borderRadius: BorderRadius.full,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  pageRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    backgroundColor: Palette.primaryShade1,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    marginBottom: Spacing.md,
  },
  chapterBadge: {
    width: 36,
    height: 36,
    borderRadius: BorderRadius.md,
    backgroundColor: Palette.secondaryTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chapterNumber: {
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.sm,
    color: Palette.primaryShade4,
  },
  chapterInfo: {
    flex: 1,
    gap: 2,
  },
  chapterName: {
    fontFamily: Fonts.medium,
    fontSize: FontSizes.md,
    color: Palette.white,
  },
  chapterMeta: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.xs,
    color: Palette.base500,
  },
  arabicName: {
    fontFamily: Fonts.regular,
    fontSize: FontSizes.lg,
    color: Palette.primaryShade4,
  },
  divider: {
    height: 1,
    backgroundColor: Palette.primaryShade1,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.md,
  },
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
});
