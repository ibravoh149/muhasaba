import { useSyncExternalStore } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { isAxiosError } from 'axios';

import type { LogDeedPayload } from '@/types/deed';

import { api } from './api';

const STORAGE_KEY = 'pending-logs-v1';
const LOG_TIMEOUT_MS = 15_000;

let pending: LogDeedPayload[] = [];
let loaded = false;
let flushing: Promise<number> | null = null;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((l) => l());
}

async function load() {
  if (loaded) return;
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    pending = raw ? (JSON.parse(raw) as LogDeedPayload[]) : [];
  } catch {
    pending = [];
  }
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

export function postLog(payload: LogDeedPayload) {
  return api.post('/users-deeds/log', payload, { timeout: LOG_TIMEOUT_MS });
}

/** Keeps a log on the phone until the server can be reached. A newer log for the same goal and day replaces the older one. */
export async function queueLog(payload: LogDeedPayload) {
  await load();
  pending = [...pending.filter((p) => !sameEntry(p, payload)), payload];
  await save();
}

/** Sends the waiting logs in order. Resolves with how many reached the server. */
export function flushPendingLogs(): Promise<number> {
  flushing ??= (async () => {
    await load();
    let sent = 0;
    for (const payload of [...pending]) {
      try {
        await postLog(payload);
        sent += 1;
      } catch (error) {
        if (isConnectionError(error)) break;
        // Otherwise the server refused it (goal removed, day no longer allowed), and
        // retrying cannot help, so it is dropped.
      }
      pending = pending.filter((p) => p !== payload);
      await save();
    }
    return sent;
  })().finally(() => {
    flushing = null;
  });
  return flushing;
}

export async function clearPendingLogs() {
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
