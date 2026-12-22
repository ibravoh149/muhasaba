import AsyncStorage from '@react-native-async-storage/async-storage';

import { isIslamHouseUrl } from '@/lib/library';

// Books the user has opened, newest first, with how far down each one they had scrolled.
// Kept on the phone only, one list per account.

export type ReadingEntry = {
  url: string;
  title: string;
  author: string;
  size: string;
  sourceUrl: string;
  cover: string;
  offset: number;
  fraction: number;
  // Set by the viewer that knows pages; older entries have only the scroll position.
  page?: number;
  pages?: number;
  openedAt: number;
};

export type BookInfo = Pick<ReadingEntry, 'url' | 'title' | 'author' | 'size' | 'sourceUrl' | 'cover'>;

// The reader takes a book's details from here, never from its link, so a link from outside
// the app cannot put its own title or picture into the reading list.
const opened = new Map<string, BookInfo>();

export function noteBook(book: BookInfo) {
  opened.set(book.url, book);
}

export function notedBook(url: string | null): BookInfo | null {
  return (url && opened.get(url)) || null;
}

const MAX_BOOKS = 12;
const keyFor = (userId: string) => `library-reading:${userId}`;

function isEntry(value: unknown): value is ReadingEntry {
  const e = value as ReadingEntry | null;
  return (
    !!e &&
    isIslamHouseUrl(e.url) &&
    typeof e.title === 'string' &&
    (e.cover === '' || isIslamHouseUrl(e.cover)) &&
    typeof e.offset === 'number' &&
    typeof e.fraction === 'number' &&
    typeof e.openedAt === 'number'
  );
}

export async function loadReadingList(userId: string): Promise<ReadingEntry[]> {
  try {
    const raw = await AsyncStorage.getItem(keyFor(userId));
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter(isEntry) : [];
  } catch {
    return [];
  }
}

export async function saveReading(userId: string, entry: ReadingEntry): Promise<void> {
  const others = (await loadReadingList(userId)).filter((e) => e.url !== entry.url);
  const list = [entry, ...others].slice(0, MAX_BOOKS);
  await AsyncStorage.setItem(keyFor(userId), JSON.stringify(list)).catch(() => {});
}

export function readPercent(fraction: number): number {
  return Math.max(0, Math.min(100, Math.round(fraction * 100)));
}
