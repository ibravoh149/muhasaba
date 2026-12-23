import { useCallback } from 'react';

import { useQueryClient } from '@tanstack/react-query';

import { chosenSets } from '@/lib/adhkar';
import type { DailySummary, UserDeedConfig } from '@/types/deed';

import { useLogActivity } from './use-activity-log';
import { useUserDeedConfigs } from './use-deed-configs';

const ADHKAR_KEY = 'adhkar';

export function loggedSets(summary: DailySummary | undefined, categoryId: string | undefined): string[] | null {
  const entry = summary?.categories.find((c) => c.category.id === categoryId);
  const sets = (entry?.value as { sets?: unknown } | null | undefined)?.sets;
  return Array.isArray(sets) ? (sets as string[]) : null;
}

export function useAdhkarGoal(): UserDeedConfig | undefined {
  const { data: configs = [] } = useUserDeedConfigs();
  return configs.find((c) => c.category_id.key === ADHKAR_KEY && c.isConfigured && !c.paused_at);
}

/**
 * Adds a set to the day's entry once it has been read through. Does nothing, and says so,
 * when the set is not part of the goal: reading it is still fine, it just is not tracked.
 */
export function useMarkSetDone(goal: UserDeedConfig | undefined) {
  const queryClient = useQueryClient();
  const { mutateAsync: logActivity } = useLogActivity();

  return useCallback(
    async (set: string, day: string): Promise<boolean> => {
      if (!goal || !chosenSets(goal.config).includes(set as never)) return false;
      // The entry may have changed since the screen opened, so the set is added to what it holds now.
      const key = ['daily-summary', day];
      await queryClient.refetchQueries({ queryKey: key }).catch(() => {});
      const already = loggedSets(queryClient.getQueryData<DailySummary>(key), goal.category_id.id) ?? [];
      if (already.includes(set)) return true;
      await logActivity({
        category_id: goal.category_id.id,
        user_deed_config_id: goal.id,
        date: day,
        value: { sets: [...already, set] },
      });
      return true;
    },
    [goal, queryClient, logActivity],
  );
}
