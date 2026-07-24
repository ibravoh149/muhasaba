export type CalendarType = 'gregorian' | 'hijri';

// Stub — will be replaced with actual user setting (AsyncStorage / user profile)
export function useCalendarPreference(): CalendarType {
  return 'gregorian';
}
