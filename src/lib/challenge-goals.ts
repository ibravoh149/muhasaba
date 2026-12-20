import type { UserDeedConfig } from '@/types/deed';

// Goals the app can configure and log; the server rejects challenges on anything else.
export const CHALLENGE_GOAL_KEYS = ['fard', 'nawafil', 'jumaat', 'tahajjud', 'quran'] as const;

export function isChallengeGoal(key: string | undefined): boolean {
  return !!key && (CHALLENGE_GOAL_KEYS as readonly string[]).includes(key);
}

// The server's rule for a goal that is set up. Older configs can have a real target
// without isConfigured; Jumu'ah's built-in target of 1 and a target of 0 say nothing.
export function isGoalSetUp(
  config: Pick<UserDeedConfig, 'config' | 'isConfigured' | 'category_id'> | undefined,
): boolean {
  if (!config) return false;
  if (config.isConfigured) return true;
  if (config.category_id.key === 'jumaat') return false;
  const target = config.config?.target;
  return target !== undefined && target !== null && target !== '' && target !== 0;
}
