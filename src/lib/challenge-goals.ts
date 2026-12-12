import type { UserDeedConfig } from '@/types/deed';

// Goals the app can configure and log; the server rejects challenges on anything else.
export const CHALLENGE_GOAL_KEYS = ['fard', 'nawafil', 'jumaat', 'tahajjud', 'quran'] as const;

export function isChallengeGoal(key: string | undefined): boolean {
  return !!key && (CHALLENGE_GOAL_KEYS as readonly string[]).includes(key);
}

// Older configs often have a target without isConfigured being set, so trust the target.
export function hasTarget(config: Pick<UserDeedConfig, 'config'> | undefined): boolean {
  const target = config?.config?.target;
  return target !== undefined && target !== null && target !== '';
}
