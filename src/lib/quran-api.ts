import {
  readSavedSurah,
  readSavedTimings,
  type ReciterId,
  saveSurah,
  saveTimings,
  type SurahTimings,
} from './memorize-offline';
import { readSavedChapters, readSavedPage, saveChapters, savePage, trimVerse, WORD_PARAMS } from './quran-offline';

const BASE = 'https://api.quran.com/api/v4';

export const TOTAL_QURAN_PAGES = 604;

/** Maps app language code to Quran.com translation resource ID. Arabic is excluded — no translation needed. */
export const TRANSLATION_IDS: Record<string, number> = {
  en: 20,  // Saheeh International
  de: 27,  // Frank Bubenheim and Nadeem
  fr: 136, // Montada Islamic Foundation
};

export type QuranChapter = {
  id: number;
  name_simple: string;
  name_arabic: string;
  verses_count: number;
  pages: [number, number]; // [first_page, last_page]
  revelation_place: 'makkah' | 'madinah';
};

/** One mushaf glyph: a word or a verse-end marker, drawn with that page's own font. */
export type QuranWord = {
  code_v1: string;
  line_number: number;
  char_type_name: string;
};

export type QuranVerse = {
  id: number;
  verse_key: string; // e.g. "2:5"
  verse_number: number;
  page_number: number;
  text_uthmani: string;
  translations?: readonly { resource_id: number; text: string }[];
  words?: readonly QuranWord[];
};

export async function fetchChapters(): Promise<QuranChapter[]> {
  const saved = await readSavedChapters();
  if (saved) return saved;
  const res = await fetch(`${BASE}/chapters`);
  if (!res.ok) throw new Error('Failed to fetch chapters');
  const json = (await res.json()) as { chapters: QuranChapter[] };
  await saveChapters(json.chapters);
  return json.chapters;
}

export async function fetchPageVerses(page: number, translationId?: number): Promise<QuranVerse[]> {
  const saved = await readSavedPage(page, translationId);
  if (saved) return saved;
  const translationParam = translationId ? `&translations=${translationId}` : '';
  const res = await fetch(`${BASE}/verses/by_page/${page}?fields=text_uthmani${translationParam}${WORD_PARAMS}&per_page=50`);
  if (!res.ok) throw new Error(`Failed to fetch page ${page}`);
  const json = (await res.json()) as { verses: QuranVerse[] };
  const verses = json.verses.map(trimVerse);
  await savePage(page, verses, translationId);
  return verses;
}

/** The Arabic of a page from whatever is saved on the phone, for when its translation can't be fetched. */
export async function readSavedArabicPage(page: number): Promise<QuranVerse[] | null> {
  const saved = await readSavedPage(page);
  return saved ? saved.map(({ translations: _dropped, ...verse }) => verse) : null;
}

export function toArabicNumerals(n: number): string {
  return String(n).replace(/\d/g, (d) => String.fromCharCode(0x0660 + Number(d)));
}

const CHAPTER_PAGE = 50;

async function fetchSurahPages(surah: number, from: number, to: number): Promise<QuranVerse[]> {
  const first = Math.floor((from - 1) / CHAPTER_PAGE) + 1;
  const last = Math.floor((to - 1) / CHAPTER_PAGE) + 1;
  const pages = await Promise.all(
    Array.from({ length: last - first + 1 }, async (_v, index) => {
      const res = await fetch(
        `${BASE}/verses/by_chapter/${surah}?fields=text_uthmani&per_page=${CHAPTER_PAGE}&page=${first + index}`,
      );
      if (!res.ok) throw new Error(`Failed to fetch surah ${surah}`);
      return ((await res.json()) as { verses: QuranVerse[] }).verses;
    }),
  );
  return pages.flat().map(trimVerse);
}

/** The Arabic of ayahs `from` to `to` of one surah, in order: from the phone when the surah is saved on it. */
export async function fetchSurahRange(surah: number, from: number, to: number): Promise<QuranVerse[]> {
  const verses = (await readSavedSurah(surah)) ?? (await fetchSurahPages(surah, from, to));
  return verses.filter((verse) => verse.verse_number >= from && verse.verse_number <= to);
}

// Some reciters' timings come as text instead of numbers.
type TimedAyah = { verse_key: string; segments?: (number | string)[][] };

async function fetchTimingPages(reciter: ReciterId, surah: number, from: number, to: number): Promise<SurahTimings> {
  const first = Math.floor((from - 1) / CHAPTER_PAGE) + 1;
  const last = Math.floor((to - 1) / CHAPTER_PAGE) + 1;
  const pages = await Promise.all(
    Array.from({ length: last - first + 1 }, async (_v, index) => {
      const res = await fetch(
        `${BASE}/recitations/${reciter}/by_chapter/${surah}?fields=segments&per_page=${CHAPTER_PAGE}&page=${first + index}`,
      );
      if (!res.ok) throw new Error(`Failed to fetch timings of surah ${surah}`);
      return ((await res.json()) as { audio_files: TimedAyah[] }).audio_files;
    }),
  );
  const timings: SurahTimings = {};
  for (const file of pages.flat()) {
    timings[Number(file.verse_key.split(':')[1])] = (file.segments ?? [])
      .filter((segment) => segment.length === 4)
      .map(([word, , start, end]) => [Number(word), Number(start) / 1000, Number(end) / 1000] as const);
  }
  return timings;
}

/** When a reciter says each word of ayahs `from` to `to`, by ayah number. */
export async function fetchSurahTimings(
  reciter: ReciterId,
  surah: number,
  from: number,
  to: number,
): Promise<SurahTimings> {
  return (await readSavedTimings(reciter, surah)) ?? (await fetchTimingPages(reciter, surah, from, to));
}

/** Keeps a whole surah's text on the phone, so its ranges open without a connection. */
export async function saveSurahForOffline(surah: number, ayahs: number) {
  if (!(await readSavedSurah(surah))) await saveSurah(surah, await fetchSurahPages(surah, 1, ayahs));
}

/** Keeps a reciter's word timings of a whole surah on the phone. The recitation plays without them. */
export async function saveTimingsForOffline(reciter: ReciterId, surah: number, ayahs: number) {
  if (await readSavedTimings(reciter, surah)) return;
  try {
    await saveTimings(reciter, surah, await fetchTimingPages(reciter, surah, 1, ayahs));
  } catch {
    // Without them the ayah is outlined as it plays, but not followed word by word.
  }
}
