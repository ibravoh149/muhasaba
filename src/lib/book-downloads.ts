import { useSyncExternalStore } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { Directory, File, Paths } from 'expo-file-system';

import { isBookFileUrl, isIslamHouseUrl } from '@/lib/library';
import type { BookInfo } from '@/lib/reading-list';

// Books kept on the phone so they open without internet. The files are public and shared
// on the phone, but each account has its own list: what one person saved is not shown to
// the next person who signs in.

export type DownloadedBook = BookInfo & { file: string; bytes: number; savedAt: number };

type State = {
  books: DownloadedBook[];
  // url -> fraction done (0 to 1), or -1 when the server gave no total size
  progress: Record<string, number>;
};

const STORAGE_KEY = 'library-downloads';
// The in-app viewer keeps a copy of each book it streams, named by a hash of its address.
const STREAMED_COPY = /^[0-9a-f]{40}\.pdf$/;

/** Removes the viewer's copies of streamed books, so one account's reading does not stay on the phone for the next. */
export function clearStreamedBooks() {
  try {
    for (const entry of new Directory(Paths.cache).list()) {
      if (entry instanceof File && STREAMED_COPY.test(entry.name)) entry.delete();
    }
  } catch {
    // Best effort: the system clears this folder by itself when space runs short.
  }
}
// Kept with the app's cached files so the books stay out of the phone's cloud backup.
// The system may clear them when the phone is very short of space; they can be fetched again.
const dir = () => new Directory(Paths.cache, 'library-books');
const oldDir = () => new Directory(Paths.document, 'library-books');

// Moving a file finishes later on both platforms, so each move is waited for. A book that
// could not be moved stays where it is and is tried again on the next start.
async function moveOutOfBackup() {
  const from = oldDir();
  if (!from.exists) return;
  const to = dir();
  if (!to.exists) to.create({ intermediates: true, idempotent: true });
  for (const item of from.list()) {
    if (!(item instanceof File)) continue;
    const name = item.name;
    if (!name.endsWith('.pdf')) {
      item.delete();
      continue;
    }
    if (new File(to, name).exists) {
      item.delete();
      continue;
    }
    try {
      await item.move(new File(to, name));
    } catch {
      // Left in the old folder.
    }
  }
  if (from.list().length === 0) from.delete();
}

// Where a saved book is: its usual place, or the old folder if it could not be moved yet.
function savedFile(name: string): File {
  const file = new File(dir(), name);
  if (file.exists) return file;
  const old = new File(oldDir(), name);
  return old.exists ? old : file;
}

type Stored = DownloadedBook & { owners: string[] };

let state: State = { books: [], progress: {} };
let all: Stored[] = [];
let currentUser: string | null = null;
let loaded: Promise<void> | null = null;
const listeners = new Set<() => void>();
const running = new Map<string, AbortController>();

function set(next: Partial<State>) {
  state = { ...state, ...next };
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function isDownloaded(value: unknown): value is DownloadedBook {
  const b = value as DownloadedBook | null;
  return (
    !!b &&
    isBookFileUrl(b.url) &&
    typeof b.title === 'string' &&
    typeof b.file === 'string' &&
    isSafeFileName(b.file) &&
    (b.cover === '' || isIslamHouseUrl(b.cover)) &&
    typeof b.bytes === 'number'
  );
}

// A plain file name inside the books folder: no path parts, ending in .pdf.
function isSafeFileName(name: string): boolean {
  return name.length <= 120 && name.endsWith('.pdf') && !/[\\/:*?"<>|\u0000-\u001f]/.test(name) && !name.startsWith('.');
}

// Other apps show this name when the book is opened or shared, so it starts with the title.
function readableName(title: string): string {
  const cleaned = title
    .replace(/[\\/:*?"<>|\u0000-\u001f\u0085]/g, ' ')
    .replace(/[\u0080-\u009f\u00ad\u061c\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]|\udb40[\udc00-\udc7f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^\.+/, '');
  // Cut by whole characters, so an emoji at the end is never left in half.
  return Array.from(cleaned).slice(0, 60).join('').trim();
}

function hashOf(url: string): string {
  let a = 5381;
  let b = 52711;
  for (let i = 0; i < url.length; i += 1) {
    const c = url.charCodeAt(i);
    a = (a * 33) ^ c;
    b = (b * 33) ^ c;
  }
  return `${(a >>> 0).toString(36)}${(b >>> 0).toString(36)}`;
}

function fileNameFor(book: BookInfo): string {
  const title = readableName(book.title);
  return title ? `${title} ${hashOf(book.url)}.pdf` : `${hashOf(book.url)}.pdf`;
}

function persist() {
  return AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(all)).catch(() => {});
}

const ownersOf = (value: unknown): string[] => {
  const owners = (value as { owners?: unknown }).owners;
  return Array.isArray(owners) ? owners.filter((o): o is string => typeof o === 'string') : [];
};

function showMine() {
  set({
    books: all.filter((b) => !!currentUser && b.owners.includes(currentUser)).map(({ owners: _owners, ...book }) => book),
  });
}

// Switches the list to this account. Books saved before lists were per account have no
// owner yet; they go to the first account that opens the library on this phone.
async function showFor(userId: string) {
  currentUser = userId;
  const unowned = all.some((b) => b.owners.length === 0);
  if (unowned) {
    all = all.map((b) => (b.owners.length === 0 ? { ...b, owners: [userId] } : b));
    await persist();
  }
  showMine();
}

export async function loadDownloads(userId: string): Promise<void> {
  await loadAll();
  if (userId !== currentUser || all.some((b) => b.owners.length === 0)) await showFor(userId);
}

function loadAll(): Promise<void> {
  loaded ??= (async () => {
    try {
      const raw = await AsyncStorage.getItem(STORAGE_KEY);
      const parsed: unknown = raw ? JSON.parse(raw) : [];
      const list = Array.isArray(parsed) ? parsed.filter(isDownloaded) : [];
      await moveOutOfBackup().catch(() => {});
      const folder = dir();
      // A download cut short by the app being closed leaves its half-written file behind.
      if (folder.exists) {
        for (const item of folder.list()) {
          if (item instanceof File && item.name.endsWith('.part')) item.delete();
        }
      }
      // A file removed behind the app's back (or by a restore) is no longer a download.
      all = list
        .filter((b) => savedFile(b.file).exists)
        .map((b) => ({ ...b, bytes: savedFile(b.file).size || b.bytes, owners: ownersOf(b) }));
    } catch {
      all = [];
    }
  })();
  return loaded;
}

export function useBookDownloads(): State {
  return useSyncExternalStore(subscribe, () => state);
}

export function downloadedBook(url: string | null): DownloadedBook | null {
  return (url && state.books.find((b) => b.url === url)) || null;
}

export function downloadedUri(book: DownloadedBook): string {
  return savedFile(book.file).uri;
}

// Hands the saved book to the phone's own PDF viewer.
export function openDownloaded(book: DownloadedBook): Promise<void> {
  return savedFile(book.file).preview({ title: book.title, mimeType: 'application/pdf' });
}

export function downloadedFolderUri(book: DownloadedBook): string {
  return savedFile(book.file).parentDirectory.uri;
}

async function isPdf(file: File): Promise<boolean> {
  const handle = file.open();
  try {
    const head = await handle.readBytes(5);
    return String.fromCharCode(...head) === '%PDF-';
  } finally {
    handle.close();
  }
}

export type DownloadResult = 'saved' | 'cancelled' | 'no-space' | 'failed';

// Room the phone must still have after the book is saved.
const SPARE_BYTES = 50 * 1024 * 1024;

export async function downloadBook(book: BookInfo): Promise<DownloadResult> {
  await loadAll();
  const userId = currentUser;
  if (!userId || !isBookFileUrl(book.url)) return 'failed';
  if (downloadedBook(book.url)) return 'saved';
  // Already on the phone from another account: it joins this account's list at once.
  const onPhone = all.find((b) => b.url === book.url);
  if (onPhone && savedFile(onPhone.file).exists) {
    all = all.map((b) => (b.url === book.url ? { ...b, owners: [...b.owners, userId] } : b));
    await persist();
    showMine();
    return 'saved';
  }
  if (running.has(book.url)) return 'cancelled';
  if (Paths.availableDiskSpace < SPARE_BYTES) return 'no-space';

  const controller = new AbortController();
  running.set(book.url, controller);
  set({ progress: { ...state.progress, [book.url]: 0 } });

  const folder = dir();
  const name = fileNameFor(book);
  // Written under another name first, so a download that stops halfway never looks like a book.
  const part = new File(folder, `${name}.part`);
  const done = new File(folder, name);

  let written = 0;
  try {
    if (!folder.exists) folder.create({ intermediates: true, idempotent: true });
    await File.downloadFileAsync(book.url, part, {
      idempotent: true,
      signal: controller.signal,
      onProgress: ({ bytesWritten, totalBytes }) => {
        written = bytesWritten;
        if (!running.has(book.url)) return;
        const fraction = totalBytes > 0 ? Math.min(1, bytesWritten / totalBytes) : -1;
        if (Math.abs(fraction - (state.progress[book.url] ?? 0)) < 0.02) return;
        set({ progress: { ...state.progress, [book.url]: fraction } });
      },
    });
    // A sign-in page from a hotel or cafe network arrives as a normal answer; it is not a book.
    if (!(await isPdf(part))) throw new Error('not a pdf');
    if (done.exists) done.delete();
    await part.move(done);
    const saved: Stored = {
      ...book,
      file: name,
      bytes: new File(folder, name).size || written,
      savedAt: Date.now(),
      owners: [userId],
    };
    all = [saved, ...all.filter((b) => b.url !== book.url)];
    await persist();
    showMine();
    return 'saved';
  } catch {
    if (part.exists) part.delete();
    return controller.signal.aborted ? 'cancelled' : 'failed';
  } finally {
    running.delete(book.url);
    const { [book.url]: _gone, ...rest } = state.progress;
    set({ progress: rest });
  }
}

export function cancelDownload(url: string) {
  running.get(url)?.abort();
}

export async function removeDownload(url: string) {
  const book = downloadedBook(url);
  const userId = currentUser;
  if (!book || !userId) return;
  const others = (all.find((b) => b.url === url)?.owners ?? []).filter((o) => o !== userId);
  // The file goes only when no other account on this phone still has the book.
  if (others.length === 0) {
    const file = savedFile(book.file);
    if (file.exists) file.delete();
    all = all.filter((b) => b.url !== url);
  } else {
    all = all.map((b) => (b.url === url ? { ...b, owners: others } : b));
  }
  await persist();
  showMine();
}

export function formatBytes(bytes: number, locale: string): string {
  const mb = bytes / (1024 * 1024);
  const [value, unit, digits] =
    mb >= 10 ? [mb, 'MB', 0] : mb >= 0.1 ? [mb, 'MB', 1] : [Math.max(1, bytes / 1024), 'KB', 0];
  const number = new Intl.NumberFormat(locale, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
    numberingSystem: 'latn',
  }).format(value);
  // Isolated so "7.0 MB" keeps its order inside right-to-left text.
  return `\u2066${number} ${unit}\u2069`;
}
