import { API_URL } from '@/lib/api-url';

// The /join/<code> page opens the app on the challenge (or shows the code to enter).
// EXPO_PUBLIC_SHARE_BASE_URL is the universal-link domain once there is one;
// otherwise the page beside the API (without the /api prefix) is used.
export function challengeShareUrl(code: string): string | null {
  const base =
    process.env.EXPO_PUBLIC_SHARE_BASE_URL?.replace(/\/$/, '') ??
    API_URL?.replace(/\/api\/?$/, '');
  return base ? `${base}/join/${code}` : null;
}
