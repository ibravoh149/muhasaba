import type { TFunction } from 'i18next';

export function formatMinutes(t: TFunction, minutes: number): string {
  if (minutes < 60) return t('common.durationMin', { m: minutes });
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m === 0 ? t('common.durationHr', { h }) : t('common.durationHrMin', { h, m });
}
