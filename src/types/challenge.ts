// Shapes returned by the server's /challenges endpoints. The server renames every
// `_id` to `id` before responding.

export type ChallengeState = 'active' | 'completed' | 'not_completed';
export type LeaderboardMode = 'ranked' | 'unranked' | 'group';
export type ChallengeFrequency = 'daily' | 'weekly' | 'count';
export type WeekDay = 'sun' | 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat';
export type JoinedStatusFilter = 'in_progress' | 'completed' | 'not_completed';

export const WEEK_DAYS: WeekDay[] = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];

export type ChallengeSchedule = {
  frequency: ChallengeFrequency;
  target_days: WeekDay[];
  // 'count' only: on how many days, any of them, before the end date.
  target?: number | null;
};

export type ChallengePerson = {
  id: string;
  first_name: string | null;
  last_name: string | null;
  avatar: string | null;
};

export type ChallengeCategory = {
  id: string;
  name: string;
  key: string;
  description?: string;
};

export type MyChallengeProgress = {
  completion_rate: number;
  is_completed: boolean;
  days_hit: number;
  days_scheduled: number;
  days_required: number;
  state: ChallengeState | null;
};

type ChallengeBase = {
  title: string;
  description: string;
  start_date: string;
  end_date: string;
  createdAt: string;
  code: string;
  isPrivate: boolean;
  requires_approval?: boolean;
  schedule?: ChallengeSchedule;
  leaderboard_mode?: LeaderboardMode;
};

// GET /challenges (Discover)
export type DiscoverChallenge = ChallengeBase & {
  id: string;
  deed_category: ChallengeCategory;
  created_by: ChallengePerson;
  creatorChallengesCreated: number;
  creatorCompletionRate: number;
  participantCount: number;
  hasJoinedChallenge: boolean;
  hasPendingRequest: boolean;
  myProgress?: MyChallengeProgress;
};

// GET /challenges/get-by-code/:code, wrapped in { data } (null when nothing matches).
// Same shape as a Discover entry, minus myProgress.
export type ChallengeByCode = Omit<DiscoverChallenge, 'myProgress'>;

// GET /challenges/my-challenges (Created)
export type CreatedChallenge = ChallengeBase & {
  id: string;
  status: 'draft' | 'published';
  deed_category: ChallengeCategory;
  created_by: ChallengePerson;
  participantCount: number;
  request_counts: number;
};

// GET /challenges/joined. Each row is the participation merged with its challenge,
// so `id` is the participation's id and `challenge_id` is the challenge's.
export type JoinedChallenge = ChallengeBase & {
  id: string;
  challenge_id: string;
  user_id: string;
  created_by: ChallengePerson;
  deed_category: ChallengeCategory;
  participantCount: number;
  completion_rate: number;
  is_completed: boolean;
  completed_at: string | null;
  days_hit: number;
  days_scheduled: number;
  days_required: number;
  state: ChallengeState | null;
};

// GET /challenges/:id
export type ChallengeDetail = ChallengeBase & {
  id: string;
  status: 'draft' | 'published';
  deed_category_id: ChallengeCategory;
  created_by: ChallengePerson;
  creatorChallengesCreated: number;
  creatorCompletionRate: number;
  hasJoinedChallenge: boolean;
  hasPendingRequest: boolean;
  myProgress: MyChallengeProgress | null;
  // The viewer has an open invite (they can decline it).
  invited?: boolean;
  // The creator invited the viewer, so they can join a private challenge directly.
  invitedByCreator?: boolean;
  // The creator took the viewer out; joining again goes through a request.
  removed?: boolean;
  // Only present for the creator.
  request_counts?: number;
  // In the viewer's timezone. Dates and schedule can only be edited before `started`.
  started?: boolean;
  ended?: boolean;
};

export type CursorPage<T> = {
  docs: T[];
  nextCursor: string | null;
  hasNextPage: boolean;
};

export type OffsetPage<T> = {
  docs: T[];
  totalDocs: number;
  page: number;
  hasNextPage: boolean;
  nextPage: number | null;
};

export type ParticipantUser = {
  first_name: string | null;
  last_name: string | null;
  avatar: string | null;
};

export type LeaderboardEntry = {
  id: string;
  user_id: string;
  user: ParticipantUser | null;
  completion_rate: number;
  is_completed: boolean;
  days_hit: number;
  days_scheduled: number;
  days_required: number;
  // Only in ranked mode. Ties share a rank (1, 1, 3).
  rank?: number;
};

export type GroupSummary = {
  participant_count: number;
  average_completion_rate: number;
  total_days_hit: number;
  total_days_scheduled?: number;
  completed_count: number;
};

export type Leaderboard =
  | { mode: 'group'; summary: GroupSummary }
  | ({
      mode: 'ranked' | 'unranked';
      /** Ranked mode only: the viewer's own row, even when it is below the loaded page. */
      me?: LeaderboardEntry | null;
    } & OffsetPage<LeaderboardEntry>);

export type CalendarDayStatus = 'completed' | 'exempt' | 'missed' | 'pending';

export type ProgressCalendarDay = {
  date: string;
  scheduled: boolean;
  score: number | null;
  status: CalendarDayStatus | null;
  counts: boolean;
  /** Logged well enough, but more than 2 days after the day, so it doesn't count. */
  late?: boolean;
};

export type ProgressCalendar = {
  completion_rate: number;
  days_hit: number;
  days_scheduled: number;
  days_required: number;
  state: ChallengeState | null;
  days: ProgressCalendarDay[];
};

// Previous partners, join requests and people search all return profiles.
export type PersonProfile = {
  id: string;
  user_id: string;
  first_name: string | null;
  last_name: string | null;
  avatar: string | null;
};

export type CreateChallengeBody = {
  title: string;
  description: string;
  deed_category_id: string;
  start_date: string;
  end_date: string;
  isPrivate: boolean;
  requires_approval?: boolean;
  schedule?: ChallengeSchedule;
  leaderboard_mode?: LeaderboardMode;
};

export type CreatedDraft = ChallengeBase & {
  id: string;
  status: 'draft' | 'published';
  deed_category_id: string;
};

// GET /challenges/invitations: open invites to challenges I haven't joined yet.
export type ChallengeInvitation = ChallengeBase & {
  id: string;
  deed_category?: ChallengeCategory;
  invited_by: PersonProfile | null;
  invite_message: string | null;
  invited_at: string;
};

// GET /challenges/:id/invites: invitations sent for a challenge. The creator gets all of
// them, a participant the ones they sent.
export type SentInvite = {
  user: Omit<PersonProfile, 'id'>;
  invited_by: Omit<PersonProfile, 'id'>;
  status: 'pending' | 'declined';
  invited_at: string | null;
  declined_at: string | null;
};

export type InviteResult = { invited: number; skipped: number };

export type UpdateChallengeBody = Partial<
  Pick<
    CreateChallengeBody,
    'title' | 'description' | 'isPrivate' | 'requires_approval' | 'leaderboard_mode' | 'start_date' | 'end_date' | 'schedule'
  >
>;

export type InboxType =
  | 'REQUEST_TO_JOIN_CHALLENGE'
  | 'ACCEPTED_REQUEST_TO_JOIN_CHALLENGE'
  | 'DECLINED_REQUEST_TO_JOIN_CHALLENGE'
  | 'CHALLENGE_INVITE'
  | 'CHALLENGE_ENDED'
  | 'CHALLENGE_UPDATED';

export type InboxItem = {
  id: string;
  entity_type: InboxType;
  is_read: boolean;
  createdAt: string;
  meta: { state?: 'completed' | 'not_completed' } | null;
  actor?: {
    user_id: string;
    first_name: string | null;
    last_name: string | null;
    avatar: string | null;
  };
  challenge: {
    id: string;
    title: string;
    code: string;
    deed_category_key?: string;
  };
};
