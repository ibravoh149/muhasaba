import { Directory, File, Paths } from 'expo-file-system';

import { downloadAllFonts, removeDownloadedFonts } from './mushaf-fonts';
import type { QuranChapter, QuranVerse } from './quran-api';

const BASE = 'https://api.quran.com/api/v4';
const TOTAL_CHAPTERS = 114;
const CONCURRENCY = 4;
// The text is a few MB and the page fonts about 95 MB, so the text is a small part of the bar.
const TEXT_SHARE = 0.1;

/** Asks for each word's mushaf glyph and the line it sits on in the printed Madinah mushaf. */
export const WORD_PARAMS = '&words=true&word_fields=code_v1,line_number';

/** Keeps only what the reader uses, so saved pages stay small. */
export function trimVerse(v: QuranVerse): QuranVerse {
  return {
    id: v.id,
    verse_key: v.verse_key,
    verse_number: v.verse_number,
    page_number: v.page_number,
    text_uthmani: v.text_uthmani,
    ...(v.translations
      ? { translations: v.translations.map(({ resource_id, text }) => ({ resource_id, text })) }
      : {}),
    ...(v.words
      ? {
          words: v.words.map(({ code_v1, line_number, char_type_name }) => ({
            code_v1,
            line_number,
            char_type_name,
          })),
        }
      : {}),
  };
}

// Pages live in one folder per translation; "ar" holds Arabic-only pages.
// v2: pages also carry the mushaf glyphs and line numbers.
const root = () => new Directory(Paths.document, 'quran-v2');
const editionKey = (translationId?: number) => (translationId ? `t${translationId}` : 'ar');
const editionDir = (translationId?: number) => new Directory(root(), editionKey(translationId));
const pageFile = (page: number, translationId?: number) =>
  new File(editionDir(translationId), `${page}.json`);
const completeMarker = (translationId?: number) => new File(editionDir(translationId), 'complete');
const chaptersFile = () => new File(root(), 'chapters.json');

function ensureDir(dir: Directory) {
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
}

async function readJson<T>(file: File): Promise<T | null> {
  if (!file.exists) return null;
  try {
    return JSON.parse(await file.text()) as T;
  } catch {
    return null;
  }
}

async function writeJson(file: File, value: unknown) {
  try {
    ensureDir(file.parentDirectory);
    await file.write(JSON.stringify(value));
  } catch {
    // Saving is best effort: the reader still works from the network.
  }
}

export function readSavedChapters() {
  return readJson<QuranChapter[]>(chaptersFile());
}

export function saveChapters(chapters: QuranChapter[]) {
  return writeJson(chaptersFile(), chapters);
}

/** A saved page, or null. Arabic-only reads can use any downloaded translation's copy. */
export async function readSavedPage(page: number, translationId?: number) {
  const own = await readJson<QuranVerse[]>(pageFile(page, translationId));
  if (own || translationId) return own;
  if (!root().exists) return null;
  for (const entry of root().list()) {
    if (entry instanceof Directory && entry.name.startsWith('t')) {
      const copy = await readJson<QuranVerse[]>(new File(entry, `${page}.json`));
      if (copy) return copy;
    }
  }
  return null;
}

export function savePage(page: number, verses: QuranVerse[], translationId?: number) {
  return writeJson(pageFile(page, translationId), verses);
}

export function isQuranDownloaded(translationId?: number) {
  return completeMarker(translationId).exists;
}

export function removeDownloadedQuran() {
  const dir = root();
  if (dir.exists) dir.delete();
  removeDownloadedFonts();
}

async function fetchChapterVerses(chapter: number, translationId?: number): Promise<QuranVerse[]> {
  const translationParam = translationId ? `&translations=${translationId}` : '';
  const res = await fetch(
    `${BASE}/verses/by_chapter/${chapter}?fields=text_uthmani${translationParam}${WORD_PARAMS}&per_page=300`,
  );
  if (!res.ok) throw new Error(`Failed to fetch chapter ${chapter}`);
  const json = (await res.json()) as { verses: QuranVerse[] };
  return json.verses.map(trimVerse);
}

/**
 * Downloads every page (114 chapter requests rather than 604 page requests), saves
 * them by page, then saves the mushaf page fonts. Calls onProgress with a 0–1 fraction.
 */
export async function downloadQuran(
  translationId: number | undefined,
  onProgress: (fraction: number) => void,
  signal: { cancelled: boolean },
) {
  const byPage = new Map<number, QuranVerse[]>();
  let next = 1;
  let done = 0;

  async function worker() {
    while (next <= TOTAL_CHAPTERS && !signal.cancelled) {
      const chapter = next++;
      const verses = await fetchChapterVerses(chapter, translationId);
      for (const verse of verses) {
        const list = byPage.get(verse.page_number) ?? [];
        list.push(verse);
        byPage.set(verse.page_number, list);
      }
      done++;
      onProgress((done / TOTAL_CHAPTERS) * TEXT_SHARE);
    }
  }

  await Promise.all(Array.from({ length: CONCURRENCY }, worker));
  if (signal.cancelled) return;

  ensureDir(editionDir(translationId));
  for (const [page, verses] of byPage) {
    verses.sort((a, b) => a.id - b.id);
    await pageFile(page, translationId).write(JSON.stringify(verses));
  }

  await downloadAllFonts((f) => onProgress(TEXT_SHARE + f * (1 - TEXT_SHARE)), signal);
  if (signal.cancelled) return;
  await completeMarker(translationId).write(String(Date.now()));
}
