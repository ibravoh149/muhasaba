import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

const STORAGE_KEY = '@quran_reading_session';
const PAGE_MIN_MS = 30_000;

export type QuranSessionParams = {
  configId: string;
  categoryId: string;
  mode: 'pages' | 'minutes';
  target: string | number;
  targetMin: number;
  startPage: number;
};

type PersistedSession = {
  dateKey: string;
  configId: string;
  categoryId: string;
  mode: 'pages' | 'minutes';
  target: string | number;
  targetMin: number;
  currentPage: number;
  pageTimeMs: Record<number, number>;
  countedPages: number[];
  surahsEncountered: number[];
  /** What was already logged for today when this session began; logs send baseline + session. */
  baseline?: number;
  /** The "target reached" prompt has been shown for this session. */
  prompted?: boolean;
};

export type QuranSession = PersistedSession;

/** What a session has earned so far, in the unit of its mode. */
export function sessionProgress(s: PersistedSession): number {
  return s.mode === 'pages'
    ? s.countedPages.length
    : Math.floor(computeTotalMs(s.pageTimeMs) / 60000);
}

type QuranSessionContextValue = {
  session: PersistedSession | null;
  pagesRead: number;
  liveSeconds: number;
  isTargetMet: boolean;
  initSession: (params: QuranSessionParams) => Promise<void>;
  openPage: (page: number) => void;
  onPageChange: (from: number, to: number) => void;
  /** Stops the clock and returns the session with the current page's time added. */
  pauseReading: () => PersistedSession | null;
  resumeReading: () => void;
  /** The clock only runs while the open page is actually showing its text. */
  setPageReady: (ready: boolean) => void;
  setBaseline: (value: number) => void;
  markPrompted: () => void;
  addSurahs: (ids: number[]) => void;
  /** Counts pages that were listened to, once the user has said to log them. */
  addCountedPages: (pages: number[]) => void;
  clearSession: () => Promise<void>;
};

const QuranSessionContext = createContext<QuranSessionContextValue>({
  session: null,
  pagesRead: 0,
  liveSeconds: 0,
  isTargetMet: false,
  initSession: async () => {},
  openPage: () => {},
  onPageChange: () => {},
  pauseReading: () => null,
  resumeReading: () => {},
  setPageReady: () => {},
  setBaseline: () => {},
  markPrompted: () => {},
  addSurahs: () => {},
  addCountedPages: () => {},
  clearSession: async () => {},
});

export function useQuranSession() {
  return useContext(QuranSessionContext);
}

function todayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function computeTotalMs(pageTimeMs: Record<number, number>): number {
  return Object.values(pageTimeMs).reduce((s, ms) => s + ms, 0);
}


export function QuranSessionProvider({ children }: Readonly<{ children: React.ReactNode }>) {
  const [session, setSession] = useState<PersistedSession | null>(null);
  const sessionRef = useRef<PersistedSession | null>(null);
  useEffect(() => { sessionRef.current = session; });

  // Runtime state — not persisted
  const pageEnteredAtRef = useRef<number | null>(null);
  const [elapsedMs, setElapsedMs] = useState(0);
  const isReaderOpenRef = useRef(false);
  const pageReadyRef = useRef(true);
  const startClock = () => {
    pageEnteredAtRef.current = pageReadyRef.current ? Date.now() : null;
  };

  useEffect(() => {
    if (!isReaderOpenRef.current) return;
    const id = setInterval(() => {
      const enteredAt = pageEnteredAtRef.current;
      const s = sessionRef.current;
      // Count the page as soon as it has been read long enough, not only on leaving it,
      // so the target can be reached while still on the last page.
      if (s && enteredAt && s.mode === 'pages' && !s.countedPages.includes(s.currentPage)) {
        const total = (s.pageTimeMs[s.currentPage] ?? 0) + (Date.now() - enteredAt);
        if (total >= PAGE_MIN_MS) {
          const flushed = flushCurrentPage(s);
          startClock();
          sessionRef.current = flushed;
          persist(flushed);
          setElapsedMs(0);
          return;
        }
      }
      setElapsedMs(enteredAt ? Date.now() - enteredAt : 0);
    }, 1000);
    return () => clearInterval(id);
  });

  // Load persisted session on mount; clear if stale day
  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (!raw) return;
        const stored = JSON.parse(raw) as PersistedSession;
        if (stored.dateKey === todayKey()) {
          setSession(stored);
        } else {
          AsyncStorage.removeItem(STORAGE_KEY).catch(() => {});
        }
      })
      .catch(() => {});
  }, []);

  function persist(updated: PersistedSession) {
    setSession(updated);
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(updated)).catch(() => {});
  }

  function flushCurrentPage(s: PersistedSession): PersistedSession {
    const enteredAt = pageEnteredAtRef.current;
    if (!enteredAt) return s;
    const elapsed = Date.now() - enteredAt;
    pageEnteredAtRef.current = null;
    const accumulated = (s.pageTimeMs[s.currentPage] ?? 0) + elapsed;
    const alreadyCounted = s.countedPages.includes(s.currentPage);
    const nowCounted = !alreadyCounted && accumulated >= PAGE_MIN_MS;
    return {
      ...s,
      pageTimeMs: { ...s.pageTimeMs, [s.currentPage]: accumulated },
      countedPages: nowCounted ? [...s.countedPages, s.currentPage] : s.countedPages,
    };
  }

  async function initSession(params: QuranSessionParams) {
    const raw = await AsyncStorage.getItem(STORAGE_KEY).catch(() => null);
    if (raw) {
      const existing = JSON.parse(raw) as PersistedSession;
      if (
        existing.dateKey === todayKey() &&
        existing.configId === params.configId &&
        existing.mode === params.mode
      ) {
        // The goal may have been edited since the session began; measure against today's target.
        const retargeted = existing.targetMin !== params.targetMin;
        persist({
          ...existing,
          currentPage: params.startPage,
          target: params.target,
          targetMin: params.targetMin,
          prompted: retargeted ? false : existing.prompted,
        });
        return;
      }
    }
    const fresh: PersistedSession = {
      dateKey: todayKey(),
      configId: params.configId,
      categoryId: params.categoryId,
      mode: params.mode,
      target: params.target,
      targetMin: params.targetMin,
      currentPage: params.startPage,
      pageTimeMs: {},
      countedPages: [],
      surahsEncountered: [],
    };
    persist(fresh);
  }

  function openPage(page: number) {
    isReaderOpenRef.current = true;
    startClock();
    const s = sessionRef.current;
    if (!s) return;
    if (s.currentPage !== page) {
      persist({ ...s, currentPage: page });
    }
  }

  function onPageChange(from: number, to: number) {
    const s = sessionRef.current;
    if (!s) return;
    const flushed = flushCurrentPage({ ...s, currentPage: from });
    const updated = { ...flushed, currentPage: to };
    startClock();
    sessionRef.current = updated;
    // The flushed time is now in the session; leaving it in elapsedMs would count it twice.
    setElapsedMs(0);
    persist(updated);
  }

  function pauseReading() {
    const s = sessionRef.current;
    if (!s) return null;
    const flushed = flushCurrentPage(s);
    sessionRef.current = flushed;
    setElapsedMs(0);
    persist(flushed);
    isReaderOpenRef.current = false;
    return flushed;
  }

  function setBaseline(value: number) {
    const s = sessionRef.current;
    if (!s || s.baseline !== undefined) return;
    const updated = { ...s, baseline: value };
    sessionRef.current = updated;
    persist(updated);
  }

  function markPrompted() {
    const s = sessionRef.current;
    if (!s || s.prompted) return;
    const updated = { ...s, prompted: true };
    sessionRef.current = updated;
    persist(updated);
  }

  function resumeReading() {
    isReaderOpenRef.current = true;
    startClock();
  }

  function setPageReady(ready: boolean) {
    if (pageReadyRef.current === ready) return;
    pageReadyRef.current = ready;
    if (!isReaderOpenRef.current) return;
    if (ready) {
      startClock();
      return;
    }
    const s = sessionRef.current;
    if (!s) {
      pageEnteredAtRef.current = null;
      return;
    }
    const flushed = flushCurrentPage(s);
    sessionRef.current = flushed;
    setElapsedMs(0);
    persist(flushed);
  }

  function addSurahs(ids: number[]) {
    const s = sessionRef.current;
    if (!s) return;
    const merged = [...new Set([...s.surahsEncountered, ...ids])];
    if (merged.length === s.surahsEncountered.length) return;
    persist({ ...s, surahsEncountered: merged });
  }

  function addCountedPages(pages: number[]) {
    const s = sessionRef.current;
    if (!s) return;
    const updated = { ...s, countedPages: [...new Set([...s.countedPages, ...pages])] };
    sessionRef.current = updated;
    persist(updated);
  }

  async function clearSession() {
    pageEnteredAtRef.current = null;
    isReaderOpenRef.current = false;
    // Cleared at once so a pause that is already on its way cannot bring the session back.
    sessionRef.current = null;
    setSession(null);
    await AsyncStorage.removeItem(STORAGE_KEY).catch(() => {});
  }

  // Live computed values — recalculated on every elapsedMs tick
  const pagesRead = session ? session.countedPages.length : 0;

  const liveSeconds = session
    ? (computeTotalMs(session.pageTimeMs) + elapsedMs) / 1000
    : 0;

  const pagesMetTarget = pagesRead >= (session?.targetMin ?? 0);
  const timeMetTarget = liveSeconds / 60 >= (session?.targetMin ?? 0);
  const modeMetTarget = session?.mode === 'pages' ? pagesMetTarget : timeMetTarget;
  const isTargetMet = session ? modeMetTarget : false;

  const value = useMemo(
    () => ({ session, pagesRead, liveSeconds, isTargetMet, initSession, openPage, onPageChange, pauseReading, resumeReading, setPageReady, setBaseline, markPrompted, addSurahs, addCountedPages, clearSession }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [session, pagesRead, liveSeconds, isTargetMet],
  );

  return (
    <QuranSessionContext.Provider value={value}>
      {children}
    </QuranSessionContext.Provider>
  );
}
