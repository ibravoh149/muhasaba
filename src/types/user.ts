export type NotificationConfig = {
  notification_time: { hour: number; minute: number };
};

export type NotificationSettings = {
  has_subscribed_for_push_notification: boolean;
  push_notification_tokens: string[];
  salat_notification: {
    is_on: boolean;
    salat_notification_config: NotificationConfig | null;
  };
  fasting_notification: {
    is_on: boolean;
    fasting_notification_config: NotificationConfig | null;
  };
  daily_notification: {
    is_on: boolean;
    daily_notification_config: {
      notification_time: { minute: number; hour: number };
    } | null;
  };
  challenge_notification?: { is_on: boolean };
};

export type UserLocation = {
  country: string | null;
  city: string | null;
  latitude: number | null;
  longitude: number | null;
  timezone: string | null;
};

export type ProfileResponse = {
  _id: string;
  user_id: string;
  first_name: string;
  last_name: string;
  avatar: string | null;
  phone: string | null;
  gender: string | null;
  location: UserLocation | null;
  language: string | null;
  device_timezone?: string | null;
  onboarding_completed: boolean;
  notification: NotificationSettings;
  createdAt: string;
  updatedAt: string;
  has_activity: boolean;
  is_discoverable: boolean;
};

export type UpdateProfileBody = {
  first_name?: string;
  last_name?: string;
  phone?: string;
  avatar?: string;
  language?: string;
  location?: Partial<UserLocation>;
  is_discoverable?: boolean;
};

export type UpdateNotificationSettingBody = {
  push_notification_token?: string;
  has_subscribed_for_push_notification?: boolean;
  salat_notification?: {
    is_on: boolean;
    salat_notification_config?: NotificationConfig;
  };
  daily_notification?: {
    is_on: boolean;
    daily_notification_config?: {
      notification_time: { hour: number; minute: number };
    };
  };
  fasting_notification?: {
    is_on: boolean;
    fasting_notification_config?: NotificationConfig;
  };
  challenge_notification?: { is_on: boolean };
};
