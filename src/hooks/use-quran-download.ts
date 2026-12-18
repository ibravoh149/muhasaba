import { useCallback, useSyncExternalStore } from 'react';

import { Paths } from 'expo-file-system';

import { useLanguage } from '@/context/language';
import { TRANSLATION_IDS } from '@/lib/quran-api';
import { downloadQuran, isQuranDownloaded, removeDownloadedQuran } from '@/lib/quran-offline';

export type QuranDownloadState =
  | { status: 'idle' }
  | { status: 'downloading'; progress: number }
  | { status: 'done' }
  | { status: 'error'; noSpace?: boolean };

type Status = QuranDownloadState['status'];

// Module-level so the download keeps going when the user leaves the screen.
let state: QuranDownloadState = { status: 'idle' };
let signal = { cancelled: false };
const listeners = new Set<() => void>();

function setState(next: QuranDownloadState) {
  state = next;
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

// Text plus the page fonts come to about 100 MB.
const NEEDED_BYTES = 150 * 1024 * 1024;

function hasRoom(): boolean {
  try {
    return Paths.availableDiskSpace >= NEEDED_BYTES;
  } catch {
    return true;
  }
}

async function start(translationId: number | undefined) {
  if (state.status === 'downloading') return;
  if (!hasRoom()) {
    setState({ status: 'error', noSpace: true });
    return;
  }
  signal = { cancelled: false };
  const mine = signal;
  setState({ status: 'downloading', progress: 0 });
  try {
    await downloadQuran(translationId, (progress) => {
      if (!mine.cancelled) setState({ status: 'downloading', progress });
    }, mine);
    if (!mine.cancelled) setState({ status: 'done' });
  } catch {
    if (!mine.cancelled) setState({ status: 'error', noSpace: !hasRoom() });
  }
}

// What is already saved stays, so starting again picks up from there.
function cancel() {
  signal.cancelled = true;
  setState({ status: 'idle' });
}

function remove() {
  signal.cancelled = true;
  removeDownloadedQuran();
  setState({ status: 'idle' });
}

/** Download of the whole Quran, with the translation for the app language when there is one. */
export function useQuranDownload() {
  const { language } = useLanguage();
  const translationId = TRANSLATION_IDS[language];
  const current = useSyncExternalStore(subscribe, () => state);

  // "done" is read from disk so switching to a language with another translation shows the button again.
  let status: Status;
  if (current.status === 'downloading') status = 'downloading';
  else if (isQuranDownloaded(translationId)) status = 'done';
  else status = current.status === 'error' ? 'error' : 'idle';
  const progress = current.status === 'downloading' ? current.progress : 0;

  const download = useCallback(() => start(translationId), [translationId]);

  const noSpace = status === 'error' && current.status === 'error' && !!current.noSpace;

  return { status, progress, noSpace, download, cancel, remove };
}
