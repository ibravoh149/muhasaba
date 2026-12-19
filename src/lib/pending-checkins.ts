import AsyncStorage from '@react-native-async-storage/async-storage';

import { api } from './api';
import { isConnectionError } from './pending-logs';

const STORAGE_KEY = 'pending-checkins-v1';

type Pending = Record<string, number>;

async function read(): Promise<Pending> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Pending) : {};
  } catch {
    return {};
  }
}

export function putCheckin(date: string, level: number) {
  return api.put(`/checkins/${date}`, { level }, { timeout: 15_000 });
}

/** Keeps a check-in answer on the phone until the server can be reached; the latest answer for a day wins. */
export async function queueCheckin(date: string, level: number) {
  const pending = await read();
  pending[date] = level;
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(pending));
}

export async function pendingCheckin(date: string): Promise<number | null> {
  return (await read())[date] ?? null;
}

export async function flushPendingCheckins(): Promise<void> {
  const pending = await read();
  for (const [date, level] of Object.entries(pending)) {
    try {
      await putCheckin(date, level);
    } catch (error) {
      if (isConnectionError(error)) return;
    }
    const latest = await read();
    if (latest[date] === level) delete latest[date];
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(latest));
  }
}

export async function clearPendingCheckins() {
  await AsyncStorage.removeItem(STORAGE_KEY);
}
