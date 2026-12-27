import { Directory, File, Paths } from 'expo-file-system';

import type { QuranVerse } from './quran-api';
import type { AyahRange } from './surahs';

/** The reciters whose ayah-by-ayah recordings can be played, by their number at Quran.com. */
export const RECITERS = [
  { id: 7, name: 'alafasy', base: 'https://verses.quran.com/Alafasy/mp3' },
  { id: 6, name: 'husary', base: 'https://mirrors.quranicaudio.com/everyayah/Husary_64kbps' },
  { id: 9, name: 'minshawi', base: 'https://verses.quran.com/Minshawi/Murattal/mp3' },
  { id: 2, name: 'abdulbaset', base: 'https://verses.quran.com/AbdulBaset/Murattal/mp3' },
  { id: 3, name: 'sudais', base: 'https://verses.quran.com/Sudais/mp3' },
  { id: 10, name: 'shuraym', base: 'https://verses.quran.com/Shuraym/mp3' },
  { id: 4, name: 'shatri', base: 'https://verses.quran.com/Shatri/mp3' },
  { id: 5, name: 'rifai', base: 'https://verses.quran.com/Rifai/mp3' },
  { id: 11, name: 'tablawi', base: 'https://mirrors.quranicaudio.com/everyayah/Mohammad_al_Tablaway_128kbps' },
  { id: 12, name: 'husaryMuallim', base: 'https://mirrors.quranicaudio.com/everyayah/Husary_Muallim_128kbps' },
  { id: 1, name: 'abdulbasetMujawwad', base: 'https://verses.quran.com/AbdulBaset/Mujawwad/mp3' },
  { id: 8, name: 'minshawiMujawwad', base: 'https://verses.quran.com/Minshawi/Mujawwad/mp3' },
] as const;
export type ReciterId = (typeof RECITERS)[number]['id'];
export const DEFAULT_RECITER: ReciterId = 7;
export const isReciter = (id: unknown): id is ReciterId => RECITERS.some((reciter) => reciter.id === id);
const baseOf = (reciter: ReciterId) => RECITERS.find((item) => item.id === reciter)!.base;

/** When each word of an ayah is recited: its place among the ayah's words, then start and end in seconds. */
export type WordTiming = readonly [word: number, start: number, end: number];
export type SurahTimings = Record<number, WordTiming[]>;

// v2: recordings and timings are kept by reciter.
const root = () => new Directory(Paths.document, 'memorize-v2');
const textFile = (surah: number) => new File(new Directory(root(), 'text'), `${surah}.json`);
const timingsFile = (reciter: ReciterId, surah: number) =>
  new File(new Directory(root(), 'timings', String(reciter)), `${surah}.json`);
const pad = (n: number) => String(n).padStart(3, '0');
const audioName = (surah: number, ayah: number) => `${pad(surah)}${pad(ayah)}.mp3`;
const audioDir = (reciter: ReciterId) => new Directory(root(), 'audio', String(reciter));
const audioFile = (reciter: ReciterId, surah: number, ayah: number) =>
  new File(audioDir(reciter), audioName(surah, ayah));

/** Clears what an earlier version of the app saved, which this one does not read. */
export function removeOldSaves() {
  const old = new Directory(Paths.document, 'memorize-v1');
  if (old.exists) old.delete();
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
  const folder = file.parentDirectory;
  if (!folder.exists) folder.create({ intermediates: true, idempotent: true });
  await file.write(JSON.stringify(value));
}

export const readSavedSurah = (surah: number) => readJson<QuranVerse[]>(textFile(surah));
export const saveSurah = (surah: number, verses: QuranVerse[]) => writeJson(textFile(surah), verses);
export async function readSavedTimings(reciter: ReciterId, surah: number): Promise<SurahTimings | null> {
  const saved = await readJson<Record<number, (number | string)[][]>>(timingsFile(reciter, surah));
  if (!saved) return null;
  const timings: SurahTimings = {};
  // Timings saved before the words' places were made numbers may hold them as text.
  for (const [ayah, words] of Object.entries(saved)) {
    timings[Number(ayah)] = words.map(([word, start, end]) => [Number(word), Number(start), Number(end)] as const);
  }
  return timings;
}
export const saveTimings = (reciter: ReciterId, surah: number, timings: SurahTimings) =>
  writeJson(timingsFile(reciter, surah), timings);

/** A reciter's recording of one ayah: the copy on the phone when there is one. */
export function ayahAudioSource(reciter: ReciterId, surah: number, ayah: number) {
  const saved = audioFile(reciter, surah, ayah);
  return saved.exists ? saved.uri : `${baseOf(reciter)}/${audioName(surah, ayah)}`;
}

const ayahsOf = (range: AyahRange) => Array.from({ length: range.to - range.from + 1 }, (_v, i) => range.from + i);

export function isRangeSaved(reciter: ReciterId, range: AyahRange) {
  return (
    textFile(range.surah).exists && ayahsOf(range).every((ayah) => audioFile(reciter, range.surah, ayah).exists)
  );
}

/** Saves a reciter's recording of each ayah of the range. Calls onProgress with a 0–1 fraction. */
export async function saveRangeAudio(
  reciter: ReciterId,
  range: AyahRange,
  onProgress: (fraction: number) => void,
  signal: { cancelled: boolean },
) {
  const folder = audioDir(reciter);
  if (!folder.exists) folder.create({ intermediates: true, idempotent: true });
  const ayahs = ayahsOf(range);
  let next = 0;
  let done = 0;
  async function worker() {
    while (next < ayahs.length && !signal.cancelled) {
      const ayah = ayahs[next++];
      const file = audioFile(reciter, range.surah, ayah);
      if (!file.exists) {
        try {
          await File.downloadFileAsync(`${baseOf(reciter)}/${audioName(range.surah, ayah)}`, file, {
            idempotent: true,
          });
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

/** Removes a reciter's saved recording of the range. The text stays: it is small and other ranges of the surah use it. */
export function removeRangeAudio(reciter: ReciterId, range: AyahRange) {
  for (const ayah of ayahsOf(range)) {
    const file = audioFile(reciter, range.surah, ayah);
    if (file.exists) file.delete();
  }
}
