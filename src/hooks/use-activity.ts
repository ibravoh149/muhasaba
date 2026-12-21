import { useQuery } from '@tanstack/react-query';

import { api } from '@/lib/api';
import type { HeatmapEntry } from '@/types/deed';

export function useRangeActivity(startDate: string, endDate: string): ActivityResult {
  const { data, isLoading } = useQuery({
    queryKey: ['heatmap', 'range', startDate, endDate],
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      const { data: entries } = await api.get<HeatmapEntry[]>('/users-deeds/heatmap', {
        params: { startDate, endDate },
      });
      const record: Record<string, number> = {};
      for (const entry of entries) {
        if (entry.score !== null) record[entry.date] = entry.score;
      }
      return record;
    },
  });
  return { data: data ?? {}, isLoading };
}

export interface ActivityResult {
  data: Record<string, number>;
  isLoading: boolean;
  exemptDays?: readonly string[];
}

function toDateParam(year: number, month: number, day: number): string {
  return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function useMonthlyActivity(year: number, month: number): ActivityResult {
  const today = new Date();
  const isCurrentMonth = today.getFullYear() === year && today.getMonth() === month;
  const startDate = toDateParam(year, month, 1);
  const endDate = isCurrentMonth
    ? toDateParam(today.getFullYear(), today.getMonth(), today.getDate())
    : toDateParam(year, month, new Date(year, month + 1, 0).getDate());

  const { data, isLoading } = useQuery({
    queryKey: ['heatmap', year, month],
    staleTime: isCurrentMonth ? 0 : Infinity,
    queryFn: async () => {
      const { data: entries } = await api.get<HeatmapEntry[]>('/users-deeds/heatmap', {
        params: { startDate, endDate },
      });
      const record: Record<string, number> = {};
      for (const entry of entries) {
        if (entry.score !== null) record[entry.date] = entry.score;
      }
      return record;
    },
  });

  return { data: data ?? {}, isLoading };
}

export function useCategoryMonthlyActivity(
  categoryId: string | undefined,
  year: number,
  month: number,
): ActivityResult {
  const today = new Date();
  const isCurrentMonth = today.getFullYear() === year && today.getMonth() === month;
  const startDate = toDateParam(year, month, 1);
  const endDate = isCurrentMonth
    ? toDateParam(today.getFullYear(), today.getMonth(), today.getDate())
    : toDateParam(year, month, new Date(year, month + 1, 0).getDate());

  const { data, isLoading } = useQuery({
    queryKey: ['heatmap', 'category', categoryId, year, month],
    enabled: !!categoryId,
    staleTime: isCurrentMonth ? 0 : Infinity,
    queryFn: async () => {
      const { data: entries } = await api.get<HeatmapEntry[]>(
        `/users-deeds/heatmap/category/${categoryId}`,
        { params: { startDate, endDate } },
      );
      const record: Record<string, number> = {};
      const exemptDays: string[] = [];
      for (const entry of entries) {
        if (entry.score !== null) record[entry.date] = entry.score;
        if (entry.exempt) exemptDays.push(entry.date);
      }
      return { record, exemptDays };
    },
  });

  return { data: data?.record ?? NO_ACTIVITY, isLoading, exemptDays: data?.exemptDays };
}

const NO_ACTIVITY: Record<string, number> = {};
