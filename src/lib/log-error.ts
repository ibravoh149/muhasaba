import { Alert } from 'react-native';

import { isAxiosError } from 'axios';

import i18n from '@/i18n';

import { getApiError } from './api-error';

/** Tells the user their entry was not saved; the form stays open so they can try again. */
export function alertLogNotSaved(error: unknown) {
  const offline = isAxiosError(error) && !error.response;
  const key = getApiError(error);
  let body = i18n.t('errors.logNotSavedBody');
  if (offline) body = i18n.t('errors.logNotSavedOffline');
  else if (key !== 'common.error') body = i18n.t(key);
  Alert.alert(i18n.t('errors.logNotSavedTitle'), body);
}

/** Same, for a change to goals or settings that didn't reach the server. */
export function alertChangeNotSaved(error: unknown) {
  const offline = isAxiosError(error) && !error.response;
  const key = getApiError(error);
  let body = i18n.t('errors.changeNotSavedBody');
  if (offline) body = i18n.t('errors.changeNotSavedOffline');
  else if (key !== 'common.error') body = i18n.t(key);
  Alert.alert(i18n.t('errors.logNotSavedTitle'), body);
}
