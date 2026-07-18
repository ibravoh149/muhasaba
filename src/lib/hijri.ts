export const HIJRI_MONTHS = [
  'Muharram',
  'Safar',
  "Rabi' al-Awwal",
  "Rabi' al-Thani",
  'Jumada al-Awwal',
  'Jumada al-Thani',
  'Rajab',
  "Sha'ban",
  'Ramadan',
  'Shawwal',
  "Dhul-Qa'dah",
  'Dhul-Hijjah',
];

export const GREGORIAN_MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export const ISLAMIC_DAY_NAMES = [
  "Yaumal Ahad",
  "Yaumal Ithnayn",
  "Yaumal Thulatha'",
  "Yaumal Arba'a",
  "Yaumal Khamees",
  "Yaumal Jumu'ah",
  'As-Sabt',
];

export interface HijriDate {
  day: number;
  month: number;
  year: number;
  monthName: string;
  dayName: string;
}

function parseHijriParts(date: Date): { day: number; month: number; year: number } {
  const parts = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', {
    day: 'numeric',
    month: 'numeric',
    year: 'numeric',
  }).formatToParts(date);

  const get = (type: string) =>
    Number.parseInt(parts.find(p => p.type === type)?.value ?? '0', 10);

  return { day: get('day'), month: get('month'), year: get('year') };
}

export function toHijri(date: Date): HijriDate {
  const { day, month, year } = parseHijriParts(date);
  return {
    day,
    month,
    year,
    monthName: HIJRI_MONTHS[month - 1] ?? '',
    dayName: ISLAMIC_DAY_NAMES[date.getDay()] ?? '',
  };
}

export function hijriMonthStart(hijriYear: number, hijriMonth: number): Date {
  const today = new Date();
  const todayH = parseHijriParts(today);

  const yearDiff = hijriYear - todayH.year;
  const monthDiff = hijriMonth - todayH.month;
  // 1 Hijri year ≈ 354.37 days, 1 month ≈ 29.53 days
  const approxDays = yearDiff * 354 + monthDiff * 29.53 - todayH.day + 1;

  const candidate = new Date(today);
  candidate.setDate(Math.round(today.getDate() + approxDays));

  // Search ±15 days to find exact Hijri day 1
  for (let adj = -15; adj <= 15; adj++) {
    const test = new Date(candidate);
    test.setDate(candidate.getDate() + adj);
    const h = parseHijriParts(test);
    if (h.year === hijriYear && h.month === hijriMonth && h.day === 1) {
      return test;
    }
  }

  return candidate;
}

export function hijriDaysInMonth(hijriYear: number, hijriMonth: number): number {
  const nextMonth = hijriMonth === 12 ? 1 : hijriMonth + 1;
  const nextYear = hijriMonth === 12 ? hijriYear + 1 : hijriYear;

  const start = hijriMonthStart(hijriYear, hijriMonth);
  const end = hijriMonthStart(nextYear, nextMonth);

  return Math.round((end.getTime() - start.getTime()) / (24 * 60 * 60 * 1000));
}
