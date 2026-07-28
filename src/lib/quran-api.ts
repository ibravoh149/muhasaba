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

export type QuranVerse = {
  id: number;
  verse_key: string; // e.g. "2:5"
  verse_number: number;
  page_number: number;
  text_uthmani: string;
  translations?: readonly { resource_id: number; text: string }[];
};

export async function fetchChapters(): Promise<QuranChapter[]> {
  const res = await fetch(`${BASE}/chapters`);
  if (!res.ok) throw new Error('Failed to fetch chapters');
  const json = (await res.json()) as { chapters: QuranChapter[] };
  return json.chapters;
}

export async function fetchPageVerses(page: number, translationId?: number): Promise<QuranVerse[]> {
  const translationParam = translationId ? `&translations=${translationId}` : '';
  const res = await fetch(`${BASE}/verses/by_page/${page}?fields=text_uthmani${translationParam}&per_page=50`);
  if (!res.ok) throw new Error(`Failed to fetch page ${page}`);
  const json = (await res.json()) as { verses: QuranVerse[] };
  return json.verses;
}

export function toArabicNumerals(n: number): string {
  return String(n).replace(/\d/g, (d) => String.fromCharCode(0x0660 + Number(d)));
}
