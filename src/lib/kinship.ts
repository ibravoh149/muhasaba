import type { TFunction } from 'i18next';

export const KIN_TARGET_MAX = 20;
export const KIN_EXTRA_MAX = 20;

/** The rhythms a group can have, in days; null is "no rhythm". */
export const KIN_RHYTHMS: readonly (number | null)[] = [null, 7, 14, 30, 90];

const DAY_MS = 86_400_000;

function daysSince(day: string, today: string): number {
  return Math.round((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${day}T00:00:00Z`)) / DAY_MS);
}

export function lastReachedText(lastReachedOn: string | null, today: string, t: TFunction): string {
  if (!lastReachedOn) return t('kinship.neverReached');
  const days = daysSince(lastReachedOn, today);
  if (days <= 0) return t('kinship.reachedToday');
  if (days === 1) return t('kinship.reachedYesterday');
  return t('kinship.reachedDaysAgo', { count: days });
}

export function rhythmText(everyDays: number | null, t: TFunction): string {
  switch (everyDays) {
    case null:
      return t('kinship.rhythm.none');
    case 7:
      return t('kinship.rhythm.weekly');
    case 14:
      return t('kinship.rhythm.twoWeeks');
    case 30:
      return t('kinship.rhythm.monthly');
    case 90:
      return t('kinship.rhythm.quarterly');
    default:
      return t('kinship.rhythm.everyDays', { count: everyDays });
  }
}

/** The digits a WhatsApp link needs; null when the number has no country code to go by. */
export function whatsappDigits(phone: string | null): string | null {
  if (!phone) return null;
  const trimmed = phone.trim();
  const digits = trimmed.replace(/\D/g, '');
  if (trimmed.startsWith('+') && digits.length >= 8) return digits;
  if (trimmed.startsWith('00') && digits.length >= 10) return digits.slice(2);
  return null;
}

export function initialOf(name: string): string {
  return [...name.trim()][0]?.toLocaleUpperCase() ?? '?';
}

export const KIN_PEOPLE_MAX = 300;
export const KIN_GROUPS_MAX = 20;

/** 'all', 'none' for people without a group, or a group's id. */
export type KinGroupFilter = string;

type Person = { name: string; phone: string | null; group_id: string | null };

/** The people a search and a group chip leave: the search looks at name, group name and number. */
export function filterKin<T extends Person>(
  people: T[],
  groups: { id: string; name: string }[],
  search: string,
  group: KinGroupFilter,
): T[] {
  const groupName = new Map(groups.map((g) => [g.id, g.name.toLocaleLowerCase()]));
  const needle = search.trim().toLocaleLowerCase();
  // Only a search that is nothing but a number is matched against phone numbers.
  const digits = /^[\d\s+().-]+$/.test(needle) ? needle.replace(/\D/g, '') : '';
  return people.filter((person) => {
    const own = person.group_id && groupName.has(person.group_id) ? person.group_id : null;
    if (group === 'none' ? own !== null : group !== 'all' && own !== group) return false;
    if (!needle) return true;
    if (person.name.toLocaleLowerCase().includes(needle)) return true;
    if (own && groupName.get(own)?.includes(needle)) return true;
    return digits.length >= 3 && (person.phone ?? '').replace(/\D/g, '').includes(digits);
  });
}
