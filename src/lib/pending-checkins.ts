import { useSyncExternalStore } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { isAxiosError } from 'axios';

import { api } from './api';
import { isTemporaryFailure } from './pending-logs';

const STORAGE_KEY = 'pending-checkins-v1';

type Pending = Record<string, number>;

let pending: Pending = {};
let loaded = false;
let flushing: Promise<void> | null = null;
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
  let stored: Pending = {};
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    stored = raw ? (JSON.parse(raw) as Pending) : {};
  } catch {
    stored = {};
  }
  if (loaded || generation !== startedIn) return;
  pending = stored;
  loaded = true;
  emit();
}

async function save() {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(pending));
  emit();
}

export function putCheckin(date: string, level: number) {
  return api.put(`/checkins/${date}`, { level }, { timeout: 15_000 });
}

/** Keeps a check-in answer on the phone until the server can be reached; the latest answer for a day wins. */
export async function queueCheckin(date: string, level: number) {
  await load();
  pending = { ...pending, [date]: level };
  await save();
}

export async function pendingCheckin(date: string): Promise<number | null> {
  await load();
  return pending[date] ?? null;
}

/** Forgets a waiting answer once a newer one for that day has reached the server. */
export async function dropPendingCheckin(date: string) {
  await load();
  if (!(date in pending)) return;
  const { [date]: _sent, ...rest } = pending;
  pending = rest;
  await save();
}

export function flushPendingCheckins(): Promise<void> {
  flushing ??= (async () => {
    await load();
    const startedIn = generation;
    for (const [date, level] of Object.entries(pending)) {
      if (pending[date] !== level) continue;
      try {
        sending = putCheckin(date, level);
        await sending;
      } catch (error) {
        if (isTemporaryFailure(error)) return;
        if (isAxiosError(error) && error.response?.status === 401) return;
        // Otherwise the server refused it, and retrying cannot help, so it is dropped.
      } finally {
        sending = null;
      }
      if (generation !== startedIn) return;
      if (pending[date] === level) await dropPendingCheckin(date);
    }
  })().finally(() => {
    flushing = null;
  });
  return flushing;
}

/** Resolves once the request the send loop has out has finished, so a direct save cannot be overtaken by it. */
export function pendingCheckinsSettled(): Promise<unknown> {
  return sending?.catch(() => {}) ?? Promise.resolve();
}

export async function clearPendingCheckins() {
  generation += 1;
  pending = {};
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

export function usePendingCheckinCount(): number {
  return useSyncExternalStore(subscribe, () => Object.keys(pending).length);
}
