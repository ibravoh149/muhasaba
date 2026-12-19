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

import { ProgressBar } from '@/components/progress-bar';
import { QuranDownloadCard, QuranSavedLink } from '@/components/quran-download-card';
import { ThemedText } from '@/components/themed-text';
import { BorderRadius, Fonts, FontSizes, Palette, Spacing } from '@/constants/theme';
import { useQuranChapters } from '@/hooks/use-quran-chapters';
import { type QuranChapter, TOTAL_QURAN_PAGES } from '@/lib/quran-api';
import { chapterOfPage, foldArabic, JUZ_COUNT, juzOfPage, juzStartPage, readBookmarks, readLastPage } from '@/lib/quran-reader-prefs';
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
      <ThemedText style={styles.chapterNumber}>{chapter.id}</ThemedText>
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

  const surahAt = (page: number) => chapterOfPage(chapters, page)?.name_simple;
  const listHeader = query.trim() ? (
    goToPage ? (
      <Pressable
        style={({ pressed }) => [styles.goToRow, pressed && styles.rowPressed]}
        onPress={() => openPage(goToPage)}
        accessibilityRole="button"
      >
        <View style={styles.chapterInfo}>
          <ThemedText style={styles.chapterName}>{t('quranReader.goToPage', { page: goToPage })}</ThemedText>
          {surahAt(goToPage) ? <ThemedText style={styles.chapterMeta}>{surahAt(goToPage)}</ThemedText> : null}
        </View>
        <Ionicons name="chevron-forward" size={18} color={Palette.base500} style={flipInRtl} />
      </Pressable>
    ) : undefined
  ) : (
    <>
      {lastPage ? (
        <Pressable
          style={({ pressed }) => [styles.continueCard, pressed && styles.rowPressed]}
          onPress={() => openPage(lastPage)}
          accessibilityRole="button"
        >
          <View style={styles.continueTop}>
            <View style={styles.chapterInfo}>
              <ThemedText style={styles.chapterMeta}>{t('quranReader.continueReading')}</ThemedText>
              <ThemedText style={styles.continueTitle} numberOfLines={1}>
                {[surahAt(lastPage), t('quranReader.pageIndicator', { page: lastPage })].filter(Boolean).join(' · ')}
              </ThemedText>
            </View>
            <View style={styles.continuePill}>
              <ThemedText style={styles.continuePillText}>{t('quranReader.continueShort')}</ThemedText>
            </View>
          </View>
          <ProgressBar
            progress={Math.round((lastPage / TOTAL_QURAN_PAGES) * 100)}
            height={4}
            fillColor={Palette.primaryShade3}
          />
          <View style={styles.continueCaptions}>
            <ThemedText style={styles.chapterMeta}>{t('quranReader.juz', { juz: juzOfPage(lastPage) })}</ThemedText>
            <ThemedText style={styles.chapterMeta}>
              {t('quranReader.pagesOf', { page: lastPage, total: TOTAL_QURAN_PAGES })}
            </ThemedText>
          </View>
        </Pressable>
      ) : null}
      <QuranDownloadCard hideWhenSaved />
      {bookmarks.length > 0 ? (
        <>
          <ThemedText style={styles.sectionLabel}>{t('quranReader.bookmarks')}</ThemedText>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipRow}
            style={styles.chipScroll}
          >
            {bookmarks.map((page) => (
              <Pressable
                key={page}
                style={({ pressed }) => [styles.chip, pressed && styles.rowPressed]}
                onPress={() => openPage(page)}
                accessibilityRole="button"
                accessibilityLabel={`${t('quranReader.bookmark')}, ${t('quranReader.pageIndicator', { page })}`}
              >
                <Ionicons name="bookmark" size={12} color={Palette.accent} />
                <ThemedText style={styles.chipLabel}>{[surahAt(page), page].filter(Boolean).join(' · ')}</ThemedText>
              </Pressable>
            ))}
          </ScrollView>
        </>
      ) : null}
      <ThemedText style={styles.sectionLabel}>{t('quranReader.jumpToJuz')}</ThemedText>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chipRow}
        style={styles.chipScroll}
      >
        {Array.from({ length: JUZ_COUNT }, (_, i) => i + 1).map((juz) => (
          <Pressable
            key={juz}
            style={({ pressed }) => [styles.chip, pressed && styles.rowPressed]}
            onPress={() => openPage(juzStartPage(juz))}
            accessibilityRole="button"
          >
            <ThemedText style={styles.chipLabel}>{t('quranReader.juz', { juz })}</ThemedText>
          </Pressable>
        ))}
      </ScrollView>
      <View style={styles.surahsHeader}>
        <ThemedText style={styles.sectionLabel}>{t('quranReader.surahs')}</ThemedText>
        <QuranSavedLink />
      </View>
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
        <ThemedText style={styles.title}>{t('dashboard.quran')}</ThemedText>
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
  root: { flex: 1, backgroundColor: Palette.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  backBtn: { width: 28, alignItems: 'flex-start' },
  title: { flex: 1, fontFamily: Fonts.bold, fontSize: FontSizes.xl, color: Palette.white },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginHorizontal: Spacing.md,
    marginBottom: Spacing.sm + 4,
    backgroundColor: Palette.primaryShade1,
    borderRadius: BorderRadius.lg,
    paddingHorizontal: Spacing.md,
    paddingVertical: 10,
  },
  searchInput: { flex: 1, fontFamily: Fonts.regular, fontSize: FontSizes.md, color: Palette.white, padding: 0 },
  list: { paddingHorizontal: Spacing.md, paddingBottom: Spacing.xl },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: Spacing.sm + 1, gap: Spacing.sm + 4 },
  rowPressed: { opacity: 0.7 },
  sectionLabel: {
    fontFamily: Fonts.medium,
    fontSize: FontSizes.xs,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    color: Palette.base400,
    marginBottom: Spacing.sm,
  },
  surahsHeader: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' },
  chipScroll: { marginHorizontal: -Spacing.md, marginBottom: Spacing.md },
  chipRow: { gap: Spacing.sm, paddingHorizontal: Spacing.md },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs + 2,
    backgroundColor: Palette.primaryShade1,
    borderRadius: BorderRadius.full,
    paddingHorizontal: Spacing.sm + 5,
    paddingVertical: Spacing.xs + 3,
  },
  chipLabel: { fontFamily: Fonts.medium, fontSize: FontSizes.xs + 1, color: Palette.white },
  continueCard: {
    backgroundColor: Palette.primaryShade1,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md - 2,
    gap: Spacing.sm,
    marginBottom: Spacing.md,
  },
  continueTop: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm + 4, marginBottom: 2 },
  continueTitle: { fontFamily: Fonts.semiBold, fontSize: FontSizes.md, lineHeight: 22, color: Palette.white },
  continuePill: {
    backgroundColor: Palette.primary,
    borderRadius: BorderRadius.full,
    paddingHorizontal: Spacing.md - 1,
    paddingVertical: Spacing.xs + 3,
  },
  continuePillText: { fontFamily: Fonts.semiBold, fontSize: FontSizes.xs, color: Palette.white },
  continueCaptions: { flexDirection: 'row', justifyContent: 'space-between' },
  goToRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    backgroundColor: Palette.primaryShade1,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    marginBottom: Spacing.sm,
  },
  chapterNumber: {
    width: 28,
    textAlign: 'center',
    fontFamily: Fonts.semiBold,
    fontSize: FontSizes.sm,
    color: Palette.primaryShade3,
  },
  chapterInfo: { flex: 1 },
  chapterName: { fontFamily: Fonts.medium, fontSize: 15, lineHeight: 20, color: Palette.white },
  chapterMeta: { fontFamily: Fonts.regular, fontSize: FontSizes.xs, lineHeight: 16, color: Palette.base400 },
  arabicName: { fontFamily: Fonts.regular, fontSize: FontSizes.lg, lineHeight: 28, color: Palette.primaryShade4 },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: Palette.base700 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.md },
  errorText: { fontFamily: Fonts.regular, fontSize: FontSizes.md, color: Palette.base400 },
  retryBtn: {
    backgroundColor: Palette.primary,
    borderRadius: BorderRadius.full,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.lg,
  },
  retryLabel: { fontFamily: Fonts.semiBold, fontSize: FontSizes.sm, color: Palette.white },
});
