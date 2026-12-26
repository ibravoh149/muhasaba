import type { UserDeedConfig } from '@/types/deed';

/**
 * The first day a goal can be logged for: the day it was first added, as the server counts
 * it (a UTC day). Days inside a later pause are still refused by the server on save.
 */
export function goalStartDay(config: UserDeedConfig | undefined): Date | undefined {
  const starts = [...(config?.activation_periods ?? []).map((p) => p.activated_at), config?.activated_at]
    .map((at) => (at ? new Date(at).getTime() : NaN))
    .filter((ms) => !Number.isNaN(ms));
  if (starts.length === 0) return undefined;
  const first = new Date(Math.min(...starts));
  return new Date(first.getUTCFullYear(), first.getUTCMonth(), first.getUTCDate());
}
