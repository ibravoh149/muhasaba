import { isAxiosError } from 'axios';

const ERROR_MAP: Record<string, string> = {
  'invalid-credentials': 'auth.invalidCredentials',
  'account-not-verified': 'auth.emailNotVerified',
  'email-already-exists': 'auth.emailAlreadyExists',
  'email-not-sent': 'auth.emailNotSentRetry',
  'wrong-auth-method': 'errors.wrongAuthMethod',
  'invalid-verification-token': 'errors.invalidVerificationToken',
  'invalid-refresh-token': 'errors.invalidRefreshToken',
  'refresh-token-expired': 'errors.refreshTokenExpired',
  'invalid-reset-token': 'errors.invalidResetToken',
  'account-not-found': 'errors.accountNotFound',
  'invalid-pin': 'errors.invalidPin',
  'invalid-oauth-state': 'errors.invalidOAuthState',
  'profile-not-found': 'errors.profileNotFound',
  'forbidden': 'errors.forbidden',
  'admin-access-required': 'errors.adminAccessRequired',
  'missing-permissions': 'errors.missingPermissions',
  'insufficient-permissions': 'errors.insufficientPermissions',
  'deed-not-tracked': 'errors.deedNotTracked',
  'requester-not-tracking': 'errors.requesterNotTracking',
  'goal-not-found': 'errors.goalNotFound',
  'goal-paused': 'errors.goalPaused',
  'visit-busy': 'errors.visitBusy',
  'visit-place-not-found': 'errors.visitPlaceNotFound',
  'visit-plan-not-found': 'errors.visitPlanNotFound',
  'too-many-visit-places': 'errors.tooManyVisitPlaces',
  'too-many-visit-plans': 'errors.tooManyVisitPlans',
  'visit-already-planned': 'errors.visitAlreadyPlanned',
  'too-many-visits-a-day': 'errors.tooManyVisitsADay',
  'visit-needs-a-name': 'errors.visitNeedsAName',
  'visit-plan-date-invalid': 'errors.visitPlanDateInvalid',
  'visit-log-invalid': 'errors.visitLogInvalid',
  'alms-log-invalid': 'errors.almsLogInvalid',
  'kindness-log-invalid': 'errors.kindnessLogInvalid',
  'memorization-log-invalid': 'errors.memorizationLogInvalid',
  'alms-recipient-not-found': 'errors.almsRecipientNotFound',
  'too-many-alms-recipients': 'errors.tooManyAlmsRecipients',
  'goal-not-active-that-day': 'errors.goalNotActiveThatDay',
  'dhikr-not-found': 'errors.dhikrNotFound',
  'too-many-own-adhkar': 'errors.tooManyOwnAdhkar',
  'kin-contact-not-found': 'errors.kinContactNotFound',
  'kin-group-not-found': 'errors.kinGroupNotFound',
  'kin-phone-in-use': 'errors.kinPhoneInUse',
  'too-many-kin-contacts': 'errors.tooManyKinContacts',
  'too-many-kin-groups': 'errors.tooManyKinGroups',
  'join-request-not-found': 'errors.joinRequestNotFound',
  'deed-not-configured': 'errors.deedNotConfigured',
  'challenge-goal-not-supported': 'errors.challengeGoalNotSupported',
  'challenge-count-invalid': 'errors.challengeCountInvalid',
  'challenge-not-found': 'errors.challengeNotFound',
  'challenge-not-joinable': 'errors.challengeNotJoinable',
  'challenge-nothing-left-to-schedule': 'errors.challengeNothingLeftToSchedule',
  'challenge-not-enough-days-left': 'errors.challengeNotEnoughDaysLeft',
  'challenge-invalid-dates': 'errors.challengeInvalidDates',
  'challenge-already-started': 'errors.challengeAlreadyStarted',
  'challenge-start-in-past': 'errors.challengeStartInPast',
  'invalid-id': 'errors.invalidId',
  'incorrect-password': 'errors.incorrectPassword',
  'invalid-current-password': 'errors.incorrectPassword',
  'invalid-apple-token': 'errors.invalidAppleToken',
  'challenge-ended-cannot-delete': 'errors.challengeEndedCannotDelete',
  'library-unavailable': 'errors.libraryUnavailable',
  'challenge-ended-cannot-leave': 'errors.challengeEndedCannotLeave',
  'creator-cannot-leave': 'errors.creatorCannotLeave',
  'challenge-too-long': 'errors.challengeTooLong',
  'challenge-full': 'errors.challengeFull',
  'cannot-remove-participant': 'errors.cannotRemoveParticipant',
  'cannot-report-yourself': 'errors.cannotReportYourself',
  'invalid-deed-date': 'errors.invalidDeedDate',
  'deed-date-in-future': 'errors.deedDateInFuture',
  'contact-update-failed': 'errors.contactUpdateFailed',
  'invalid-resource-id': 'errors.invalidResourceId',
};

export function getApiError(error: unknown): string {
  if (isAxiosError(error)) {
    if (error.response?.status === 429) return 'errors.tooManyRequests';

    const code: string =
      (error.response?.data?.code as string | undefined) ??
      (error.response?.data?.error as string | undefined) ??
      '';

    if (code && ERROR_MAP[code]) return ERROR_MAP[code];

    // Fallback for raw MongoDB / unstructured errors
    const message = (error.response?.data?.message as string | undefined) ?? '';
    if (message.includes('duplicate key') || message.includes('E11000')) return 'auth.emailAlreadyExists';
  }
  return 'common.error';
}

export function isNotFoundError(error: unknown): boolean {
  return isAxiosError(error) && error.response?.status === 404;
}
