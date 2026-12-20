import { useRouter } from 'expo-router';

import { useUserDeedConfigs } from '@/hooks/use-deed-configs';
import { isGoalSetUp } from '@/lib/challenge-goals';
import type { UserDeedConfig } from '@/types/deed';

export function useOpenGoalSetup() {
  const router = useRouter();
  return (config: UserDeedConfig) =>
    router.push({
      pathname: '/(goal-config)/[categoryId]',
      params: {
        categoryId: config.id,
        categoryKey: config.category_id.key,
        categoryName: config.category_id.name,
      },
    });
}

// Opens today's log for a challenge's goal, the same screen "Update" uses on Home.
// A goal without a target can't be logged properly, so that opens its setup instead.
export function useOpenChallengeLog() {
  const router = useRouter();
  const openSetup = useOpenGoalSetup();
  const { data: configs = [] } = useUserDeedConfigs();

  return (category: { id: string; key: string } | undefined) => {
    const config = category && configs.find((c) => c.category_id.id === category.id);
    if (!config || !category) return false;
    if (isGoalSetUp(config)) {
      router.push(`/(questionnaire)/${config.id}?categoryKey=${category.key}`);
    } else {
      openSetup(config);
    }
    return true;
  };
}
