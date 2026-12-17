import { Directory, File, Paths } from 'expo-file-system';
import * as Font from 'expo-font';

// The Madinah mushaf is typeset with one font per page (King Fahd Complex "QCF" fonts).
// They are fetched from Quran.com when a page is first opened and kept on the phone.
const FONT_BASE = 'https://static.qurancdn.com/fonts/quran';

export const SURAH_NAMES_FONT = 'QCF_SurahNames';

const dir = () => new Directory(Paths.document, 'quran-fonts');
const pending = new Map<string, Promise<string>>();

async function ensureFont(family: string, url: string): Promise<string> {
  if (Font.isLoaded(family)) return family;
  const running = pending.get(family);
  if (running) return running;

  const task = (async () => {
    const folder = dir();
    if (!folder.exists) folder.create({ intermediates: true, idempotent: true });
    const file = new File(folder, `${family}.ttf`);
    if (!file.exists) await File.downloadFileAsync(url, file, { idempotent: true });
    try {
      await Font.loadAsync(family, { uri: file.uri });
    } catch (error) {
      // A half-written download would fail forever; drop it so the next try fetches again.
      if (file.exists) file.delete();
      throw error;
    }
    return family;
  })();

  pending.set(family, task);
  try {
    return await task;
  } finally {
    pending.delete(family);
  }
}

const pageFontUrl = (page: number) => `${FONT_BASE}/hafs/v1/ttf/p${page}.ttf`;
const surahNamesUrl = `${FONT_BASE}/surah-names/v1/sura_names.ttf`;
const TOTAL_PAGES = 604;

/** Saves every page font (about 95 MB) so the mushaf writing works offline. */
export async function downloadAllFonts(
  onProgress: (fraction: number) => void,
  signal: { cancelled: boolean },
) {
  const folder = dir();
  if (!folder.exists) folder.create({ intermediates: true, idempotent: true });
  const jobs: [string, string][] = [[SURAH_NAMES_FONT, surahNamesUrl]];
  for (let page = 1; page <= TOTAL_PAGES; page++) jobs.push([`QCF_P${page}`, pageFontUrl(page)]);

  let next = 0;
  let done = 0;
  async function worker() {
    while (next < jobs.length && !signal.cancelled) {
      const [family, url] = jobs[next++];
      const file = new File(folder, `${family}.ttf`);
      if (!file.exists) await File.downloadFileAsync(url, file, { idempotent: true });
      done++;
      onProgress(done / jobs.length);
    }
  }
  await Promise.all(Array.from({ length: 6 }, worker));
}

export function removeDownloadedFonts() {
  const folder = dir();
  if (folder.exists) folder.delete();
}

export function ensurePageFont(page: number) {
  return ensureFont(`QCF_P${page}`, pageFontUrl(page));
}

export function ensureSurahNamesFont() {
  return ensureFont(SURAH_NAMES_FONT, surahNamesUrl);
}

/** The surah-name font draws "surah" and a 3-digit chapter number as calligraphy. */
export function surahNameGlyphs(chapterId: number) {
  return `${String(chapterId).padStart(3, '0')}surah`;
}
