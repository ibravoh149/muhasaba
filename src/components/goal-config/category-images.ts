import type { ImageSourcePropType } from 'react-native';

export const CATEGORY_IMAGES: Record<string, ImageSourcePropType> = {
  salat: require('@/assets/images/goals/salat.png'),
  fard: require('@/assets/images/goals/salat.png'),
  nawafil: require('@/assets/images/goals/salat.png'),
  tahajjud: require('@/assets/images/goals/tahajjud.png'),
  jumaat: require('@/assets/images/goals/jumaat.png'),
  quran: require('@/assets/images/goals/quran.png'),
  kinship: require('@/assets/images/goals/kinship.png'),
  fasting: require('@/assets/images/goals/fasting.png'),
  adhkar: require('@/assets/images/goals/adhkar.png'),
  almsGiving: require('@/assets/images/goals/almsGiving.png'),
  islamicLearning: require('@/assets/images/goals/islamicLearning.png'),
  kindness: require('@/assets/images/goals/kindness.png'),
  visitation: require('@/assets/images/goals/visitation.png'),
};

export const FARD_PRAYERS = ['fajr', 'duhr', 'asr', 'maghrib', 'isha'] as const;
export type FardPrayer = (typeof FARD_PRAYERS)[number];

export const NAWAFIL_PRAYERS = [
  'sunnah_fajr',
  'sunnah_duhr_before',
  'sunnah_duhr_after',
  'sunnah_asr',
  'sunnah_maghrib',
  'sunnah_isha_before',
  'sunnah_isha_after',
  'witr',
] as const;
export type NawafilPrayer = (typeof NAWAFIL_PRAYERS)[number];

export type AnyPrayer = FardPrayer | NawafilPrayer;

export const DURATION_OPTIONS = [
  { key: '15', labelKey: 'goalConfig.min15' },
  { key: '30', labelKey: 'goalConfig.min30' },
  { key: '45', labelKey: 'goalConfig.min45' },
  { key: '60', labelKey: 'goalConfig.hour1' },
] as const;
