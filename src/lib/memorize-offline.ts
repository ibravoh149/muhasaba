import { Directory, File, Paths } from 'expo-file-system';

import type { QuranVerse } from './quran-api';
import type { AyahRange } from './surahs';

const AUDIO_BASE = 'https://verses.quran.com/Alafasy/mp3';

/** When each word of an ayah is recited: its place among the ayah's words, then start and end in seconds. */
export type WordTiming = readonly [word: number, start: number, end: number];
export type SurahTimings = Record<number, WordTiming[]>;

const root = () => new Directory(Paths.document, 'memorize-v1');
const textFile = (surah: number) => new File(new Directory(root(), 'text'), `${surah}.json`);
const timingsFile = (surah: number) => new File(new Directory(root(), 'timings'), `${surah}.json`);
const pad = (n: number) => String(n).padStart(3, '0');
const audioName = (surah: number, ayah: number) => `${pad(surah)}${pad(ayah)}.mp3`;
const audioFile = (surah: number, ayah: number) => new File(new Directory(root(), 'audio'), audioName(surah, ayah));

async function readJson<T>(file: File): Promise<T | null> {
  if (!file.exists) return null;
  try {
    return JSON.parse(await file.text()) as T;
  } catch {
    return null;
  }
}

async function writeJson(file: File, value: unknown) {
  const folder = file.parentDirectory;
  if (!folder.exists) folder.create({ intermediates: true, idempotent: true });
  await file.write(JSON.stringify(value));
}

export const readSavedSurah = (surah: number) => readJson<QuranVerse[]>(textFile(surah));
export const saveSurah = (surah: number, verses: QuranVerse[]) => writeJson(textFile(surah), verses);
export const readSavedTimings = (surah: number) => readJson<SurahTimings>(timingsFile(surah));
export const saveTimings = (surah: number, timings: SurahTimings) => writeJson(timingsFile(surah), timings);

/** Mishary Alafasy's recitation of one ayah: the copy on the phone when there is one. */
export function ayahAudioSource(surah: number, ayah: number) {
  const saved = audioFile(surah, ayah);
  return saved.exists ? saved.uri : `${AUDIO_BASE}/${audioName(surah, ayah)}`;
}

const ayahsOf = (range: AyahRange) => Array.from({ length: range.to - range.from + 1 }, (_v, i) => range.from + i);

export function isRangeSaved(range: AyahRange) {
  return textFile(range.surah).exists && ayahsOf(range).every((ayah) => audioFile(range.surah, ayah).exists);
}

/** Saves the recitation of each ayah of the range. Calls onProgress with a 0–1 fraction. */
export async function saveRangeAudio(
  range: AyahRange,
  onProgress: (fraction: number) => void,
  signal: { cancelled: boolean },
) {
  const folder = new Directory(root(), 'audio');
  if (!folder.exists) folder.create({ intermediates: true, idempotent: true });
  const ayahs = ayahsOf(range);
  let next = 0;
  let done = 0;
  async function worker() {
    while (next < ayahs.length && !signal.cancelled) {
      const ayah = ayahs[next++];
      const file = audioFile(range.surah, ayah);
      if (!file.exists) {
        try {
          await File.downloadFileAsync(`${AUDIO_BASE}/${audioName(range.surah, ayah)}`, file, { idempotent: true });
        } catch (error) {
          // A half-written file would play as a broken recitation for good.
          if (file.exists) file.delete();
          throw error;
        }
      }
      done++;
      onProgress(done / ayahs.length);
    }
  }
  await Promise.all(Array.from({ length: 4 }, worker));
}

/** Removes the saved recitation of the range. The text stays: it is small and other ranges of the surah use it. */
export function removeRangeAudio(range: AyahRange) {
  for (const ayah of ayahsOf(range)) {
    const file = audioFile(range.surah, ayah);
    if (file.exists) file.delete();
  }
}
