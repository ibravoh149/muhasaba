// Each surah in order: its name in Latin letters, in Arabic, and its number of ayahs.
const SURAHS: readonly (readonly [string, string, number])[] = [
  ["Al-Fatihah", "الفاتحة", 7],
  ["Al-Baqarah", "البقرة", 286],
  ["Aal-Imran", "آل عمران", 200],
  ["An-Nisa", "النساء", 176],
  ["Al-Ma'idah", "المائدة", 120],
  ["Al-An'am", "الأنعام", 165],
  ["Al-A'raf", "الأعراف", 206],
  ["Al-Anfal", "الأنفال", 75],
  ["At-Tawbah", "التوبة", 129],
  ["Yunus", "يونس", 109],
  ["Hud", "هود", 123],
  ["Yusuf", "يوسف", 111],
  ["Ar-Ra'd", "الرعد", 43],
  ["Ibrahim", "إبراهيم", 52],
  ["Al-Hijr", "الحجر", 99],
  ["An-Nahl", "النحل", 128],
  ["Al-Isra", "الإسراء", 111],
  ["Al-Kahf", "الكهف", 110],
  ["Maryam", "مريم", 98],
  ["Ta-Ha", "طه", 135],
  ["Al-Anbiya", "الأنبياء", 112],
  ["Al-Hajj", "الحج", 78],
  ["Al-Mu'minun", "المؤمنون", 118],
  ["An-Nur", "النور", 64],
  ["Al-Furqan", "الفرقان", 77],
  ["Ash-Shu'ara", "الشعراء", 227],
  ["An-Naml", "النمل", 93],
  ["Al-Qasas", "القصص", 88],
  ["Al-Ankabut", "العنكبوت", 69],
  ["Ar-Rum", "الروم", 60],
  ["Luqman", "لقمان", 34],
  ["As-Sajdah", "السجدة", 30],
  ["Al-Ahzab", "الأحزاب", 73],
  ["Saba", "سبأ", 54],
  ["Fatir", "فاطر", 45],
  ["Ya-Sin", "يس", 83],
  ["As-Saffat", "الصافات", 182],
  ["Sad", "ص", 88],
  ["Az-Zumar", "الزمر", 75],
  ["Ghafir", "غافر", 85],
  ["Fussilat", "فصلت", 54],
  ["Ash-Shura", "الشورى", 53],
  ["Az-Zukhruf", "الزخرف", 89],
  ["Ad-Dukhan", "الدخان", 59],
  ["Al-Jathiyah", "الجاثية", 37],
  ["Al-Ahqaf", "الأحقاف", 35],
  ["Muhammad", "محمد", 38],
  ["Al-Fath", "الفتح", 29],
  ["Al-Hujurat", "الحجرات", 18],
  ["Qaf", "ق", 45],
  ["Adh-Dhariyat", "الذاريات", 60],
  ["At-Tur", "الطور", 49],
  ["An-Najm", "النجم", 62],
  ["Al-Qamar", "القمر", 55],
  ["Ar-Rahman", "الرحمن", 78],
  ["Al-Waqi'ah", "الواقعة", 96],
  ["Al-Hadid", "الحديد", 29],
  ["Al-Mujadilah", "المجادلة", 22],
  ["Al-Hashr", "الحشر", 24],
  ["Al-Mumtahanah", "الممتحنة", 13],
  ["As-Saff", "الصف", 14],
  ["Al-Jumu'ah", "الجمعة", 11],
  ["Al-Munafiqun", "المنافقون", 11],
  ["At-Taghabun", "التغابن", 18],
  ["At-Talaq", "الطلاق", 12],
  ["At-Tahrim", "التحريم", 12],
  ["Al-Mulk", "الملك", 30],
  ["Al-Qalam", "القلم", 52],
  ["Al-Haqqah", "الحاقة", 52],
  ["Al-Ma'arij", "المعارج", 44],
  ["Nuh", "نوح", 28],
  ["Al-Jinn", "الجن", 28],
  ["Al-Muzzammil", "المزمل", 20],
  ["Al-Muddaththir", "المدثر", 56],
  ["Al-Qiyamah", "القيامة", 40],
  ["Al-Insan", "الإنسان", 31],
  ["Al-Mursalat", "المرسلات", 50],
  ["An-Naba", "النبأ", 40],
  ["An-Nazi'at", "النازعات", 46],
  ["Abasa", "عبس", 42],
  ["At-Takwir", "التكوير", 29],
  ["Al-Infitar", "الانفطار", 19],
  ["Al-Mutaffifin", "المطففين", 36],
  ["Al-Inshiqaq", "الانشقاق", 25],
  ["Al-Buruj", "البروج", 22],
  ["At-Tariq", "الطارق", 17],
  ["Al-A'la", "الأعلى", 19],
  ["Al-Ghashiyah", "الغاشية", 26],
  ["Al-Fajr", "الفجر", 30],
  ["Al-Balad", "البلد", 20],
  ["Ash-Shams", "الشمس", 15],
  ["Al-Layl", "الليل", 21],
  ["Ad-Duha", "الضحى", 11],
  ["Ash-Sharh", "الشرح", 8],
  ["At-Tin", "التين", 8],
  ["Al-Alaq", "العلق", 19],
  ["Al-Qadr", "القدر", 5],
  ["Al-Bayyinah", "البينة", 8],
  ["Az-Zalzalah", "الزلزلة", 8],
  ["Al-Adiyat", "العاديات", 11],
  ["Al-Qari'ah", "القارعة", 11],
  ["At-Takathur", "التكاثر", 8],
  ["Al-Asr", "العصر", 3],
  ["Al-Humazah", "الهمزة", 9],
  ["Al-Fil", "الفيل", 5],
  ["Quraysh", "قريش", 4],
  ["Al-Ma'un", "الماعون", 7],
  ["Al-Kawthar", "الكوثر", 3],
  ["Al-Kafirun", "الكافرون", 6],
  ["An-Nasr", "النصر", 3],
  ["Al-Masad", "المسد", 5],
  ["Al-Ikhlas", "الإخلاص", 4],
  ["Al-Falaq", "الفلق", 5],
  ["An-Nas", "الناس", 6],
];

export const SURAH_COUNT = SURAHS.length;
export const AYAH_TOTAL = SURAHS.reduce((sum, surah) => sum + surah[2], 0);
// The last part of the Qur'an, where most people begin.
export const JUZ_AMMA_FIRST = 78;

export type AyahRange = { surah: number; from: number; to: number };

export const ayahsIn = (surah: number) => SURAHS[surah - 1]?.[2] ?? 0;

export function surahName(surah: number, language: string): string {
  const row = SURAHS[surah - 1];
  if (!row) return String(surah);
  return language.startsWith('ar') ? row[1] : row[0];
}

// Other names people search by, beside the one shown.
const ALIASES: Record<number, readonly string[]> = {
  9: ['baraah', 'براءة'],
  17: ['bani israil', 'بني إسرائيل'],
  36: ['yaseen', 'ياسين'],
  40: ['mumin', 'المؤمن'],
  41: ['ha mim sajdah', 'حم السجدة'],
  47: ['qital', 'القتال'],
  67: ['tabarak', 'تبارك'],
  76: ['dahr', 'الدهر'],
  94: ['inshirah', 'الانشراح'],
  111: ['lahab', 'tabbat', 'اللهب', 'تبت'],
  112: ['tawhid', 'التوحيد'],
};

// What is typed and what is stored are compared in one plain form, so the many ways of
// spelling a name meet: no marks or spaces, one form of alif, ha for ta marbuta, ya for
// alif maqsura, Western digits, and long vowels written short.
function plain(text: string): string {
  return text
    .toLowerCase()
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u06f0-\u06f9]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[\u064b-\u065f\u0670\u0640]/g, '')
    .replace(/[\u0622\u0623\u0625\u0671]/g, '\u0627')
    .replace(/\u0629/g, '\u0647')
    .replace(/\u0649/g, '\u064a')
    .replace(/[^a-z0-9\u0600-\u06ff]/g, '')
    .replace(/aa/g, 'a')
    .replace(/ee|ii/g, 'i')
    .replace(/oo|uu/g, 'u');
}

const SEARCH_FORMS = SURAHS.map((row, index) =>
  [row[0], row[1], ...(ALIASES[index + 1] ?? [])].map(plain),
);

/** Surah numbers whose name (either script, or another known name) or number matches what was typed; all of them for nothing typed. */
export function searchSurahs(query: string): number[] {
  const all = SURAHS.map((_row, index) => index + 1);
  const wanted = plain(query);
  if (!wanted) return all;
  return all.filter(
    (surah) => String(surah) === wanted || SEARCH_FORMS[surah - 1].some((form) => form.includes(wanted)),
  );
}

function isRange(value: unknown): value is AyahRange {
  const range = value as Partial<AyahRange> | null;
  if (!range || typeof range !== 'object') return false;
  const { surah, from, to } = range;
  return (
    Number.isInteger(surah) &&
    Number.isInteger(from) &&
    Number.isInteger(to) &&
    (from as number) >= 1 &&
    (to as number) >= (from as number) &&
    (to as number) <= ayahsIn(surah as number)
  );
}

/** The valid ranges in a saved list, sorted, with those that touch or overlap joined. */
export function asRanges(value: unknown): AyahRange[] {
  const ranges = (Array.isArray(value) ? (value as unknown[]) : [])
    .filter(isRange)
    .map(({ surah, from, to }) => ({ surah, from, to }))
    .sort((a, b) => a.surah - b.surah || a.from - b.from);
  const joined: AyahRange[] = [];
  for (const range of ranges) {
    const before = joined[joined.length - 1];
    if (before?.surah === range.surah && range.from <= before.to + 1) before.to = Math.max(before.to, range.to);
    else joined.push(range);
  }
  return joined;
}

export const countAyahs = (ranges: AyahRange[]) => ranges.reduce((sum, range) => sum + range.to - range.from + 1, 0);

/** The surah numbers in a saved list, once each, in order. */
export function asSurahs(value: unknown): number[] {
  const raw = Array.isArray(value) ? (value as unknown[]) : [];
  return SURAHS.map((_row, index) => index + 1).filter((surah) => raw.includes(surah));
}

/** A range in words: the surah's name and its ayahs. */
export function rangeText(range: AyahRange, language: string) {
  const name = surahName(range.surah, language);
  return range.from === range.to ? `${name} ${range.from}` : `${name} ${range.from}–${range.to}`;
}
