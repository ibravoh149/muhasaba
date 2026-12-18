import AsyncStorage from '@react-native-async-storage/async-storage';

// A share link opened while signed out: the code waits here until the person is in.
const KEY = '@pending_join_code';
// An old link shouldn't surprise someone who signs in days later.
const MAX_AGE_MS = 24 * 60 * 60 * 1000;

export async function rememberJoinCode(code: string) {
  await AsyncStorage.setItem(KEY, JSON.stringify({ code, at: Date.now() }));
}

/** Returns the waiting code once, then forgets it. */
export async function takeJoinCode(): Promise<string | null> {
  const raw = await AsyncStorage.getItem(KEY);
  if (!raw) return null;
  await AsyncStorage.removeItem(KEY);
  try {
    const { code, at } = JSON.parse(raw) as { code?: string; at?: number };
    return code && at && Date.now() - at < MAX_AGE_MS ? code : null;
  } catch {
    return null;
  }
}
