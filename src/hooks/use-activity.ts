import { useMemo } from 'react';

export interface ActivityResult {
  data: Record<string, number>; // 'YYYY-MM-DD' → 0–1 completion score
  isLoading: boolean;
}

// Deterministic mock data — days without an entry count as 0 (no activity)
function generateMockData(year: number, month: number): Record<string, number> {
  const today = new Date();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const isCurrent = today.getFullYear() === year && today.getMonth() === month;
  const limit = isCurrent ? today.getDate() - 1 : daysInMonth;

  const scorePattern = [
    0.8, 1, 0.1, 0, 0.9, 0.15, 1,
    0, 0.5, 0.8, 0.6, 1, 0.2, 0.7,
    0.4, 0.9, 1, 0.5, 0.1, 0.8, 0.7,
    1, 0, 0.15, 0.9, 0.8, 1, 0.5, 0.7, 0.4,
  ];

  const result: Record<string, number> = {};
  for (let d = 1; d <= limit; d++) {
    const score = scorePattern[(d - 1) % scorePattern.length];
    if (score > 0) {
      const key = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      result[key] = score;
    }
  }
  return result;
}

// TODO: replace mock with real API call when /activity/monthly endpoint is ready
export function useMonthlyActivity(year: number, month: number): ActivityResult {
  const data = useMemo(() => generateMockData(year, month), [year, month]);
  return { data, isLoading: false };
}
