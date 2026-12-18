import { useSyncExternalStore } from 'react';

import axios from 'axios';

import { API_URL } from './api-url';

let reachable = true;
const listeners = new Set<() => void>();

/** Called by the API client: any answer from the server means we are connected. */
export function setReachable(value: boolean) {
  if (reachable === value) return;
  reachable = value;
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useServerReachable(): boolean {
  return useSyncExternalStore(subscribe, () => reachable);
}

export async function checkConnection(): Promise<boolean> {
  try {
    await axios.get('/', { baseURL: API_URL, timeout: 8000, validateStatus: () => true });
    setReachable(true);
  } catch {
    setReachable(false);
  }
  return reachable;
}
