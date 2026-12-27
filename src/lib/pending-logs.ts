import { useSyncExternalStore } from 'react';
import { Alert } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { isAxiosError } from 'axios';

import i18n from '@/i18n';
import type { LogDeedPayload } from '@/types/deed';

import { api } from './api';
import { asVisits, onTopOfWaiting } from './visiting';

const STORAGE_KEY = 'pending-logs-v1';
const LOG_TIMEOUT_MS = 15_000;

let pending: LogDeedPayload[] = [];
let loaded = false;
let flushing: Promise<number> | null = null;
// The one request the send loop has out right now.
let sending: Promise<unknown> | null = null;
// Goes up whenever the queue is wiped, so a send loop still running for the old account stops.
let generation = 0;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((l) => l());
}

async function load() {
  if (loaded) return;
  const startedIn = generation;
  let stored: LogDeedPayload[] = [];
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    stored = raw ? (JSON.parse(raw) as LogDeedPayload[]) : [];
  } catch {
    stored = [];
  }
  // Wiped while reading (sign-out right after launch): what was read belongs to the old account.
  if (loaded || generation !== startedIn) return;
  pending = stored;
  loaded = true;
  emit();
}

async function save() {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(pending));
  emit();
}

const sameEntry = (a: LogDeedPayload, b: LogDeedPayload) =>
  a.user_deed_config_id === b.user_deed_config_id && a.date === b.date;

/** True when the request never got an answer, as opposed to the server refusing it. */
export function isConnectionError(error: unknown): boolean {
  return isAxiosError(error) && !error.response;
}

/** True when trying again later could work: no answer, the server is busy or down, or it is rationing us. */
export function isTemporaryFailure(error: unknown): boolean {
  if (!isAxiosError(error)) return false;
  const status = error.response?.status;
  return status === undefined || status === 408 || status === 429 || status >= 500;
}

const sessionEnded = (error: unknown) => isAxiosError(error) && error.response?.status === 401;

export function postLog(payload: LogDeedPayload) {
  return api
    .post<{ late_for_challenges?: string[] }>('/users-deeds/log', payload, { timeout: LOG_TIMEOUT_MS })
    .then((response) => {
      // Saved for the goal, but first logged too long after the day to count for these challenges.
      const late = response.data?.late_for_challenges;
      if (Array.isArray(late) && late.length > 0) {
        Alert.alert(
          i18n.t('challenges.lateLogTitle'),
          i18n.t('challenges.lateLogBody', { count: late.length, titles: late.join(', ') }),
        );
      }
      return response;
    });
}

/**
 * A visiting log says what it started from (`was`). A waiting log for the same day never
 * reached the server, so the newer one is that waiting log with the new change on top.
 */
export async function fromWaitingStart(payload: LogDeedPayload): Promise<LogDeedPayload> {
  await load();
  const waiting = pending.find((p) => sameEntry(p, payload))?.value as { was?: unknown } | null | undefined;
  if (!Array.isArray(waiting?.was) || !payload.value || !Array.isArray(payload.value.was)) return payload;
  const merged = onTopOfWaiting(
    { visits: asVisits(waiting), was: asVisits({ visits: waiting.was }) },
    { visits: asVisits(payload.value), was: asVisits({ visits: payload.value.was }) },
  );
  return { ...payload, value: { ...payload.value, ...merged } };
}

/** Keeps a log on the phone until the server can be reached. A newer log for the same goal and day replaces the older one. */
export async function queueLog(payload: LogDeedPayload) {
  const next = await fromWaitingStart(payload);
  pending = [...pending.filter((p) => !sameEntry(p, payload)), next];
  await save();
}

/** Forgets a waiting log once a newer one for the same goal and day has reached the server. */
export async function dropPendingLog(payload: LogDeedPayload) {
  await load();
  if (!pending.some((p) => sameEntry(p, payload))) return;
  pending = pending.filter((p) => !sameEntry(p, payload));
  await save();
}

/** Sends the waiting logs in order. Resolves with how many reached the server. */
export function flushPendingLogs(): Promise<number> {
  flushing ??= (async () => {
    await load();
    const startedIn = generation;
    let sent = 0;
    for (const payload of [...pending]) {
      if (!pending.includes(payload)) continue;
      try {
        sending = postLog(payload);
        await sending;
        sent += 1;
      } catch (error) {
        if (isTemporaryFailure(error) || sessionEnded(error)) break;
        // Otherwise the server refused it (goal removed, day no longer allowed), and
        // retrying cannot help, so it is dropped.
      } finally {
        sending = null;
      }
      if (generation !== startedIn) break;
      pending = pending.filter((p) => p !== payload);
      await save();
    }
    return sent;
  })().finally(() => {
    flushing = null;
  });
  return flushing;
}

/** Resolves once the request the send loop has out has finished, so a direct save cannot be overtaken by it. */
export function pendingLogsSettled(): Promise<unknown> {
  return sending?.catch(() => {}) ?? Promise.resolve();
}

export async function clearPendingLogs() {
  generation += 1;
  pending = [];
  loaded = true;
  await AsyncStorage.removeItem(STORAGE_KEY);
  emit();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  void load();
  return () => {
    listeners.delete(listener);
  };
}

export function usePendingLogCount(): number {
  return useSyncExternalStore(subscribe, () => pending.length);
}
