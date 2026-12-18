import AsyncStorage from '@react-native-async-storage/async-storage';

import { type QuranChapter, TOTAL_QURAN_PAGES } from './quran-api';

const PREFS_KEY = 'quran-reader-prefs';
const LAST_PAGE_KEY = 'quran-last-page';
const BOOKMARKS_KEY = 'quran-bookmarks';

export const TEXT_SCALES: readonly number[] = [1, 1.2, 1.4];

export type ReaderPrefs = { showTranslation: boolean; paperMode: 'light' | 'dark'; textScale: number };

export const DEFAULT_READER_PREFS: ReaderPrefs = { showTranslation: true, paperMode: 'light', textScale: 1 };

export async function readReaderPrefs(): Promise<ReaderPrefs> {
  try {
    const saved = JSON.parse((await AsyncStorage.getItem(PREFS_KEY)) ?? '{}') as Partial<ReaderPrefs>;
    return {
      showTranslation: typeof saved.showTranslation === 'boolean' ? saved.showTranslation : DEFAULT_READER_PREFS.showTranslation,
      paperMode: saved.paperMode === 'dark' ? 'dark' : DEFAULT_READER_PREFS.paperMode,
      textScale: TEXT_SCALES.find((scale) => scale === saved.textScale) ?? DEFAULT_READER_PREFS.textScale,
    };
  } catch {
    return DEFAULT_READER_PREFS;
  }
}

export function saveReaderPrefs(prefs: ReaderPrefs) {
  AsyncStorage.setItem(PREFS_KEY, JSON.stringify(prefs)).catch(() => {});
}

export async function readLastPage(): Promise<number | null> {
  const page = Number.parseInt((await AsyncStorage.getItem(LAST_PAGE_KEY).catch(() => null)) ?? '', 10);
  return page >= 1 && page <= TOTAL_QURAN_PAGES ? page : null;
}

export function saveLastPage(page: number) {
  AsyncStorage.setItem(LAST_PAGE_KEY, String(page)).catch(() => {});
}

export async function readBookmarks(): Promise<number[]> {
  try {
    const saved = JSON.parse((await AsyncStorage.getItem(BOOKMARKS_KEY)) ?? '[]') as unknown;
    if (!Array.isArray(saved)) return [];
    return saved.filter((p): p is number => Number.isInteger(p) && p >= 1 && p <= TOTAL_QURAN_PAGES);
  } catch {
    return [];
  }
}

export function toggleBookmark(bookmarks: readonly number[], page: number): number[] {
  const next = bookmarks.includes(page)
    ? bookmarks.filter((p) => p !== page)
    : [...bookmarks, page].sort((a, b) => a - b);
  AsyncStorage.setItem(BOOKMARKS_KEY, JSON.stringify(next)).catch(() => {});
  return next;
}

// First page of each juz in the 604-page Madinah mushaf.
const JUZ_START_PAGES = [
  1, 22, 42, 62, 82, 102, 122, 142, 162, 182, 202, 222, 242, 262, 282, 302, 322, 342, 362, 382, 402, 422, 442, 462,
  482, 502, 522, 542, 562, 582,
];

export const JUZ_COUNT = JUZ_START_PAGES.length;

export function juzStartPage(juz: number): number {
  return JUZ_START_PAGES[juz - 1] ?? 1;
}

export function juzOfPage(page: number): number {
  let juz = 1;
  for (let i = 0; i < JUZ_START_PAGES.length; i++) {
    if (page >= JUZ_START_PAGES[i]) juz = i + 1;
  }
  return juz;
}

// The surah a page belongs to; where several share a page, the one the page opens in.
export function chapterOfPage(chapters: readonly QuranChapter[] | undefined, page: number): QuranChapter | undefined {
  return chapters?.find((c) => page >= c.pages[0] && page <= c.pages[1]);
}

// Letters only: no harakat, no tatweel, and alef/ya/ta-marbuta variants folded together,
// so a name typed on a plain keyboard still matches.
export function foldArabic(text: string): string {
  return text
    .replace(/[ً-ٰٟۖ-ۭـ]/g, '')
    .replace(/[آأإٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .trim();
}
