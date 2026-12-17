import { useCallback, useSyncExternalStore } from 'react';

import { useLanguage } from '@/context/language';
import { TRANSLATION_IDS } from '@/lib/quran-api';
import { downloadQuran, isQuranDownloaded, removeDownloadedQuran } from '@/lib/quran-offline';

export type QuranDownloadState =
  | { status: 'idle' }
  | { status: 'downloading'; progress: number }
  | { status: 'done' }
  | { status: 'error' };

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

async function start(translationId: number | undefined) {
  if (state.status === 'downloading') return;
  signal = { cancelled: false };
  const mine = signal;
  setState({ status: 'downloading', progress: 0 });
  try {
    await downloadQuran(translationId, (progress) => {
      if (!mine.cancelled) setState({ status: 'downloading', progress });
    }, mine);
    if (!mine.cancelled) setState({ status: 'done' });
  } catch {
    if (!mine.cancelled) setState({ status: 'error' });
  }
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

  return { status, progress, download, remove };
}
