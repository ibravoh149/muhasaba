export type DeedCategory = {
  id: string;
  key: string;
  name: string;
  description: string;
  group: string | null;
};

export type DeedProgress = {
  completed: number;
  expected: number;
  percentage: number;
};

export type UserDeedConfig = {
  _id: string;
  user_id: string;
  category_id: DeedCategory;
  deed_sub_category_id: string | null;
  isConfigured: boolean;
  config: Record<string, unknown>;
  progress?: DeedProgress;
};
