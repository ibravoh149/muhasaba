import type { UserDeedConfig } from '@/types/deed';

// Goals kept day by day; the server rejects challenges on anything else.
export const CHALLENGE_GOAL_KEYS = [
  'fard',
  'nawafil',
  'jumaat',
  'tahajjud',
  'quran',
  'adhkar',
  'islamicLearning',
  'kindness',
  'kinship',
  'fasting',
  'almsGiving',
  'visitation',
] as const;

// These aim for a number of times, so a challenge on them counts days up to its end date.
const COUNT_GOAL_KEYS: readonly string[] = ['almsGiving', 'visitation'];

export function isCountChallengeGoal(key: string | undefined): boolean {
  return !!key && COUNT_GOAL_KEYS.includes(key);
}

export function isChallengeGoal(key: string | undefined): boolean {
  return !!key && (CHALLENGE_GOAL_KEYS as readonly string[]).includes(key);
}

// The server's rule for a goal that is set up. Older configs can have a real target
// without isConfigured; Jumu'ah's built-in target of 1 and a target of 0 say nothing.
export function isGoalSetUp(
  config: Pick<UserDeedConfig, 'config' | 'isConfigured' | 'category_id'> | undefined,
): boolean {
  if (!config) return false;
  const key = config.category_id.key;
  const settings = config.config as Record<string, unknown> | null | undefined;
  if (key === 'adhkar') return Array.isArray(settings?.sets) && settings.sets.length > 0;
  if (key === 'visitation') return settings?.frequency === 'count' && Number(settings.target) > 0;
  if (key === 'kindness') return Array.isArray(settings?.acts) && settings.acts.length > 0;
  if (config.isConfigured) return true;
  if (key === 'jumaat') return false;
  if (key === 'fasting') return typeof settings?.frequency === 'string';
  const target = settings?.target;
  return target !== undefined && target !== null && target !== '' && target !== 0;
}
