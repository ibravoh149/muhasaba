export enum DeedFrequency {
  Daily = "daily",
  Weekly = "weekly",
  Count = "count",
}

export type DeedCategory = {
  id: string;
  key: string;
  name: string;
  description: string;
  group: string | null;
};

export type DeedProgress = {
  completed: number;
  exempt: number;
  expected: number;
  percentage: number;
  remaining?: number;
  period?: 'week' | 'month';
  amount?: { given: number; target: number; period: 'week' | 'month'; currency: string | null };
};

export type UserDeedConfig = {
  id: string;
  user_id: string;
  category_id: DeedCategory;
  deed_sub_category_id: string | null;
  isConfigured: boolean;
  config: Record<string, unknown>;
  progress?: DeedProgress;
  paused_at?: string | null;
  activated_at?: string | null;
  activation_periods?: { activated_at: string; deactivated_at: string | null }[];
};

export type DeedStatus = 'completed' | 'exempt';

export type LogDeedPayload = {
  category_id: string;
  user_deed_config_id: string;
  date: string; // YYYY-MM-DD
  status?: DeedStatus; // defaults to 'completed' on server
  value?: Record<string, unknown>; // not required for exempt; shape varies by category key
};

export type HeatmapEntry = {
  date: string; // YYYY-MM-DD
  score: number | null; // null = no categories expected that day
  exempt?: boolean; // per-goal heatmap only
};

export type DailySummaryCategory = {
  category: { id: string; name: string; key: string };
  was_expected: boolean;
  /** False for a goal added but not set up yet. Missing from an older server. */
  set_up?: boolean;
  /** A number of times a week or month, on no set day. Missing from an older server. */
  flexible?: boolean;
  status: DeedStatus | null;
  score: number | null;
  value: Record<string, unknown> | null;
  target_snapshot: Record<string, unknown> | null;
  logged_at: string | null;
};

export type DailySummary = {
  date: string;
  combined_score: number | null;
  categories: DailySummaryCategory[];
};
