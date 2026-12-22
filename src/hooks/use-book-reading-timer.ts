import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { useFocusEffect } from 'expo-router';

import { useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';

import type { DailySummary, UserDeedConfig } from '@/types/deed';

import { useLogActivity } from './use-activity-log';
import { useDailySummary } from './use-daily-summary';

// With no scroll or touch for this long the reader has probably put the phone down.
const IDLE_MS = 3 * 60 * 1000;
// A page counts as read once this much reading time was spent on it, so flicking through does not.
const PAGE_READ_SECONDS = 10;
const PROMPTED_KEY = 'book-target-prompted';

type Saved = { duration?: unknown; pages?: unknown; kind?: unknown; note?: unknown } | null;
type Unit = 'minutes' | 'pages';

function entryOf(summary: DailySummary | undefined, categoryId: string, unit: Unit) {
  const saved = (summary?.categories.find((c) => c.category.id === categoryId)?.value ?? null) as Saved;
  const amount = unit === 'minutes' ? saved?.duration : saved?.pages;
  return {
    amount: typeof amount === 'number' ? amount : 0,
    kind: typeof saved?.kind === 'string' ? saved.kind : undefined,
    note: typeof saved?.note === 'string' ? saved.note : undefined,
  };
}

/**
 * Counts what is really being read of a book: the screen is on this page, the app is in
 * front and the reader touched the book lately. Minutes always count; pages count when the
 * viewer reports them. What was read is added to the day's entry when reading stops.
 */
export function useBookReadingTimer({
  userId,
  config,
  reading,
  countsPages,
}: {
  userId: string | undefined;
  config: UserDeedConfig | undefined;
  reading: boolean;
  countsPages: boolean;
}) {
  const goal = config?.config as { unit?: string; target?: unknown } | undefined;
  const unit: Unit = goal?.unit === 'minutes' ? 'minutes' : 'pages';
  const target = Math.max(0, Number(goal?.target) || 0);
  // Without a daily amount there is nothing to count towards, so the plain log button stays.
  const tracked = !!config && target > 0 && (unit === 'minutes' || countsPages);
  const categoryId = config?.category_id.id;
  const configId = config?.id;

  const [today] = useState(() => format(new Date(), 'yyyy-MM-dd'));
  const { data: summary, isSuccess } = useDailySummary(config ? today : null);
  const { mutateAsync: logActivity } = useLogActivity();
  const queryClient = useQueryClient();

  const logged = isSuccess && categoryId ? entryOf(summary, categoryId, unit).amount : null;
  // What the day had when the book was opened, to tell "reached while reading" from "already met".
  const [openedAt, setOpenedAt] = useState<number | null>(null);
  if (logged !== null && openedAt === null) setOpenedAt(logged);

  const [readMinutes, setReadMinutes] = useState(0);
  const [unsaved, setUnsaved] = useState(0);
  const [idle, setIdle] = useState(false);
  const [prompt, setPrompt] = useState(false);
  const seconds = useRef(0);
  const lastTouch = useRef(0);
  const focused = useRef(false);
  const savedCount = useRef(0);
  const prompted = useRef(false);
  const wasIdle = useRef(false);
  const page = useRef({ number: 0, since: 0 });
  const pagesRead = useRef(new Set<number>());
  const unitRef = useRef(unit);
  useEffect(() => {
    unitRef.current = unit;
  }, [unit]);

  const count = useCallback(
    () => (unitRef.current === 'minutes' ? Math.floor(seconds.current / 60) : pagesRead.current.size),
    [],
  );

  const touch = useCallback(() => {
    lastTouch.current = Date.now();
  }, []);

  const settlePage = useCallback(() => {
    const { number, since } = page.current;
    if (number > 0 && seconds.current - since >= PAGE_READ_SECONDS) pagesRead.current.add(number);
  }, []);

  const onPage = useCallback(
    (number: number) => {
      if (number === page.current.number) return;
      settlePage();
      page.current = { number, since: seconds.current };
      lastTouch.current = Date.now();
      setUnsaved(count() - savedCount.current);
    },
    [settlePage, count],
  );

  useEffect(() => {
    if (!config || !reading) return;
    lastTouch.current = Date.now();
    const timer = setInterval(() => {
      if (!focused.current || AppState.currentState !== 'active') return;
      const resting = Date.now() - lastTouch.current > IDLE_MS;
      if (resting && !wasIdle.current) {
        // The wait that showed the phone was put down was not reading either.
        const floor = unitRef.current === 'minutes' ? savedCount.current * 60 : 0;
        seconds.current = Math.max(floor, page.current.since, seconds.current - IDLE_MS / 1000);
      }
      wasIdle.current = resting;
      setIdle(resting);
      if (!resting) seconds.current += 1;
      setReadMinutes(Math.floor(seconds.current / 60));
      setUnsaved(count() - savedCount.current);
    }, 1000);
    return () => clearInterval(timer);
  }, [config, reading, count]);

  const save = useCallback(async () => {
    settlePage();
    const now = count();
    const added = now - savedCount.current;
    if (!tracked || !categoryId || !configId || added <= 0) return;
    const before = savedCount.current;
    savedCount.current = now;
    setUnsaved(0);
    try {
      // The day's entry may have changed since the book was opened (the log form, another
      // phone), so what was read is added to what it holds now, and its kind and note stay.
      const key = ['daily-summary', today];
      await queryClient.refetchQueries({ queryKey: key }).catch(() => {});
      const entry = entryOf(queryClient.getQueryData<DailySummary>(key), categoryId, unit);
      await logActivity({
        category_id: categoryId,
        user_deed_config_id: configId,
        date: today,
        value: {
          ...(unit === 'minutes' ? { duration: entry.amount + added } : { pages: entry.amount + added }),
          kind: entry.kind ?? 'book',
          ...(entry.note ? { note: entry.note } : {}),
        },
      });
    } catch (error) {
      savedCount.current = before;
      setUnsaved(count() - before);
      throw error;
    }
  }, [tracked, categoryId, configId, today, unit, logActivity, queryClient, settlePage, count]);

  const saveRef = useRef(save);
  useEffect(() => {
    saveRef.current = save;
  }, [save]);

  useFocusEffect(
    useCallback(() => {
      focused.current = true;
      return () => {
        focused.current = false;
        saveRef.current().catch(() => {});
      };
    }, []),
  );

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') saveRef.current().catch(() => {});
    });
    return () => sub.remove();
  }, []);

  const total = (logged ?? 0) + Math.max(0, unsaved);
  const reached = tracked && openedAt !== null && target > 0 && openedAt < target && total >= target;
  useEffect(() => {
    if (!reached || prompted.current || !userId) return;
    prompted.current = true;
    const key = `${PROMPTED_KEY}:${userId}`;
    AsyncStorage.getItem(key)
      .then((day) => {
        if (day === today) return;
        setPrompt(true);
        return AsyncStorage.setItem(key, today);
      })
      .catch(() => {});
  }, [reached, userId, today]);

  return {
    tracked,
    unit,
    ready: logged !== null,
    target,
    amount: total,
    readMinutes,
    idle,
    prompt,
    closePrompt: () => setPrompt(false),
    touch,
    onPage,
    save,
  };
}
