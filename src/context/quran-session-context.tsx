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
};

type QuranSessionContextValue = {
  session: PersistedSession | null;
  pagesRead: number;
  liveSeconds: number;
  isTargetMet: boolean;
  initSession: (params: QuranSessionParams) => Promise<void>;
  openPage: (page: number) => void;
  onPageChange: (from: number, to: number) => void;
  pauseReading: () => void;
  resumeReading: () => void;
  addSurahs: (ids: number[]) => void;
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
  pauseReading: () => {},
  resumeReading: () => {},
  addSurahs: () => {},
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

  useEffect(() => {
    if (!isReaderOpenRef.current) return;
    const id = setInterval(() => {
      const enteredAt = pageEnteredAtRef.current;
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
      if (existing.dateKey === todayKey() && existing.configId === params.configId) {
        setSession(existing);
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
    pageEnteredAtRef.current = Date.now();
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
    pageEnteredAtRef.current = Date.now();
    persist(updated);
  }

  function pauseReading() {
    const s = sessionRef.current;
    if (!s) return;
    const flushed = flushCurrentPage(s);
    persist(flushed);
    isReaderOpenRef.current = false;
  }

  function resumeReading() {
    pageEnteredAtRef.current = Date.now();
    isReaderOpenRef.current = true;
  }

  function addSurahs(ids: number[]) {
    const s = sessionRef.current;
    if (!s) return;
    const merged = [...new Set([...s.surahsEncountered, ...ids])];
    if (merged.length === s.surahsEncountered.length) return;
    persist({ ...s, surahsEncountered: merged });
  }

  async function clearSession() {
    pageEnteredAtRef.current = null;
    isReaderOpenRef.current = false;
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
    () => ({ session, pagesRead, liveSeconds, isTargetMet, initSession, openPage, onPageChange, pauseReading, resumeReading, addSurahs, clearSession }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [session, pagesRead, liveSeconds, isTargetMet],
  );

  return (
    <QuranSessionContext.Provider value={value}>
      {children}
    </QuranSessionContext.Provider>
  );
}
