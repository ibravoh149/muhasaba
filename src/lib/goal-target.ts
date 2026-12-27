import type { TFunction } from 'i18next';

import { chosenSets } from '@/lib/adhkar';
import { scheduleText } from '@/lib/challenge-display';
import type { ChallengeSchedule, WeekDay } from '@/types/challenge';

const WEEK_DAYS: readonly string[] = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
// Goals that have a setup screen; the rest are still to come.
export const CONFIGURABLE_GOALS: readonly string[] = [
  'fard',
  'nawafil',
  'jumaat',
  'tahajjud',
  'quran',
  'fasting',
  'adhkar',
  'islamicLearning',
  'kinship',
  'almsGiving',
  'visitation',
  'kindness',
  'memorization',
];

const FARD_COUNT = 5;
const MAX_NAMED = 3;

function schedule(config: Record<string, unknown>, t: TFunction, language: string) {
  const days = Array.isArray(config.target_days)
    ? (config.target_days.filter((d) => WEEK_DAYS.includes(d as string)) as WeekDay[])
    : [];
  const weekly: ChallengeSchedule | undefined =
    config.frequency === 'weekly' && days.length > 0 && days.length < WEEK_DAYS.length
      ? { frequency: 'weekly', target_days: days }
      : undefined;
  return scheduleText(weekly, t, language);
}

function amount(config: Record<string, unknown>, t: TFunction) {
  const { target } = config;
  const unitKey = config.unit === 'minutes' ? 'goalConfig.quran.mins' : 'goalConfig.quran.pages';
  if (typeof target === 'number' && target > 0) return t(unitKey, { count: target });
  if (typeof target === 'string' && /^\d+-\d+$/.test(target)) return t(unitKey, { count: target.replace('-', '–') as never });
  return null;
}

// What the user set for a goal, in a few words; null when there is nothing to say yet.
export function describeTarget(
  key: string,
  config: Record<string, unknown> | undefined,
  t: TFunction,
  language: string,
): string | null {
  if (!config) return null;
  switch (key) {
    case 'fard':
    case 'nawafil': {
      const prayers = Array.isArray(config.prayers) ? (config.prayers as string[]) : [];
      if (prayers.length === 0) return null;
      if (key === 'fard' && prayers.length === FARD_COUNT) return t('goalTarget.allFard');
      if (prayers.length > MAX_NAMED) return t('goalTarget.prayers', { count: prayers.length });
      const names = prayers.map((p) => t(`questionnaire.prayers.${p}`, { defaultValue: p.replaceAll('_', ' ') }));
      return `${names.join(', ')} · ${t('challengeCreate.scheduleDaily')}`;
    }
    case 'tahajjud':
      return typeof config.target === 'number' && config.target > 0
        ? t('goalTarget.perNight', { amount: t('goalConfig.quran.mins', { count: config.target }) })
        : null;
    case 'jumaat':
      return t('goalTarget.everyFriday');
    case 'fasting':
      return schedule(config, t, language);
    case 'quran':
    case 'islamicLearning': {
      const text = amount(config, t);
      return text ? `${text} · ${schedule(config, t, language)}` : null;
    }
    case 'adhkar': {
      const sets = chosenSets(config);
      if (sets.length === 0) return null;
      const text =
        sets.length > 2
          ? t('adhkar.setCount', { count: sets.length })
          : sets.map((key) => t(`adhkar.sets.${key}`)).join(', ');
      return `${text} · ${schedule(config, t, language)}`;
    }
    case 'kinship': {
      const people = Math.floor(Number(config.target));
      return people > 0 ? `${t('kinship.people', { count: people })} · ${schedule(config, t, language)}` : null;
    }
    case 'memorization': {
      const ayahs = Math.floor(Number(config.target));
      return ayahs > 0 ? `${t('memorization.newAyahs', { count: ayahs })} · ${schedule(config, t, language)}` : null;
    }
    case 'kindness':
    case 'almsGiving': {
      if (key === 'kindness' && (!Array.isArray(config.acts) || config.acts.length === 0)) return null;
      if (config.frequency === 'count') {
        const times = Math.floor(Number(config.target));
        const period = config.period === 'week' ? 'week' : 'month';
        return times > 0 ? t(`alms.times_${period}`, { count: times }) : null;
      }
      return schedule(config, t, language);
    }
    case 'visitation': {
      const visits = Math.floor(Number(config.target));
      const period = config.period === 'week' ? 'week' : 'month';
      return config.frequency === 'count' && visits > 0 ? t(`visiting.visits_${period}`, { count: visits }) : null;
    }
    default:
      return null;
  }
}
