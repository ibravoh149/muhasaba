import { DIAL_COUNTRIES, type DialCountry } from '@/lib/dial-countries';

const NAME_INDEX: Record<string, 2 | 3 | 4 | 5> = { en: 2, ar: 3, de: 4, fr: 5 };

// Where several countries share a code, the one a bare code stands for.
const MAIN_COUNTRY: Record<string, string> = {
  '1': 'US',
  '7': 'RU',
  '39': 'IT',
  '44': 'GB',
  '47': 'NO',
  '61': 'AU',
  '212': 'MA',
  '262': 'RE',
  '358': 'FI',
  '590': 'GP',
  '599': 'CW',
};

// Italy keeps the leading zero of a landline number after the country code.
const KEEPS_LEADING_ZERO = new Set(['39']);

const CODES = new Set(DIAL_COUNTRIES.map((c) => c[1]));
const CODE_MAX = 3;

export function countryName(country: DialCountry, language: string): string {
  return country[NAME_INDEX[language.split('-')[0]] ?? 2];
}

export function flagOf(iso: string): string {
  return String.fromCodePoint(...[...iso.toUpperCase()].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65));
}

export function countryByIso(iso: string | null | undefined): DialCountry | undefined {
  return iso ? DIAL_COUNTRIES.find((c) => c[0] === iso.toUpperCase()) : undefined;
}

function digitsAfterPrefix(phone: string): string | null {
  const trimmed = phone.trim();
  if (trimmed.startsWith('+')) return trimmed.slice(1).replace(/\D/g, '');
  if (trimmed.startsWith('00')) return trimmed.replace(/\D/g, '').slice(2);
  return null;
}

/** The country code a number written with + or 00 starts with. */
export function dialCodeOf(phone: string): string | null {
  const digits = digitsAfterPrefix(phone);
  if (!digits) return null;
  for (let length = 1; length <= CODE_MAX; length += 1) {
    const code = digits.slice(0, length);
    if (CODES.has(code)) return code;
  }
  return null;
}

/** The country to show for a number: the one picked when it shares the number's code. */
export function countryOfPhone(phone: string, pickedIso?: string | null): DialCountry | undefined {
  const code = dialCodeOf(phone);
  if (!code) return undefined;
  const picked = countryByIso(pickedIso);
  if (picked?.[1] === code) return picked;
  return countryByIso(MAIN_COUNTRY[code]) ?? DIAL_COUNTRIES.find((c) => c[1] === code);
}

/** The number rewritten to start with the given country code. */
export function withDialCode(phone: string, code: string): string {
  const trimmed = phone.trim();
  const current = dialCodeOf(trimmed);
  let rest: string;
  if (current) {
    // Walk past the old code digit by digit so spaces and dashes inside it go too.
    let seen = 0;
    let at = trimmed.startsWith('+') ? 1 : 2;
    while (at < trimmed.length && seen < current.length) {
      if (/\d/.test(trimmed[at])) seen += 1;
      at += 1;
    }
    rest = trimmed.slice(at);
  } else {
    rest = trimmed;
  }
  rest = rest.replace(/^[\s.-]+/, '').replace(/^\(0\)\s*/, '');
  if (!/\d/.test(rest)) rest = '';
  if (!current && !KEEPS_LEADING_ZERO.has(code)) rest = rest.replace(/^(\(?)0(?=\d)/, '$1');
  return rest ? `+${code} ${rest}` : `+${code} `;
}

// Names people type that the official list spells another way.
const ALIASES: Record<string, string> = {
  US: 'usa america',
  GB: 'uk britain england',
  TR: 'turkey',
  AE: 'uae emirates',
  CI: 'ivory coast',
  KR: 'south korea',
};

const plain = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase();

const sorted = new Map<string, readonly DialCountry[]>();

function inOrderOf(language: string): readonly DialCountry[] {
  let list = sorted.get(language);
  if (!list) {
    list = [...DIAL_COUNTRIES].sort((a, b) =>
      countryName(a, language).localeCompare(countryName(b, language), language),
    );
    sorted.set(language, list);
  }
  return list;
}

/** Countries by the name shown; a search by code puts the code's main country first. */
export function searchCountries(query: string, language: string): readonly DialCountry[] {
  const all = inOrderOf(language);
  const q = plain(query.trim());
  if (!q) return all;
  const digits = q.replace(/\D/g, '');
  const found = all.filter(
    (c) =>
      plain(countryName(c, language)).includes(q) ||
      plain(c[2]).includes(q) ||
      (ALIASES[c[0]] ?? '').split(' ').some((alias) => alias.startsWith(q)) ||
      (digits !== '' && c[1].startsWith(digits)),
  );
  if (digits === '') return found;
  const rank = (c: DialCountry) => (c[1] === digits ? 0 : 1) + (MAIN_COUNTRY[c[1]] === c[0] ? 0 : 0.5);
  return [...found].sort((a, b) => rank(a) - rank(b));
}

export { DIAL_COUNTRIES, type DialCountry };
