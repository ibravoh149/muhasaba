// Languages offered on the library's language row, each named in its own language.
export const BOOK_LANGUAGES = [
  { code: 'en', name: 'English' },
  { code: 'ar', name: 'العربية' },
  { code: 'fr', name: 'Français' },
  { code: 'de', name: 'Deutsch' },
  { code: 'ha', name: 'Hausa' },
  { code: 'yo', name: 'Yorùbá' },
] as const;

export function defaultBookLanguage(appLanguage: string): string {
  const code = appLanguage.slice(0, 2).toLowerCase();
  return BOOK_LANGUAGES.some((l) => l.code === code) ? code : 'en';
}

// The reader only ever opens files and pages on IslamHouse's own hosts, over https.
export function isIslamHouseUrl(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const match = /^https:\/\/([a-z0-9.-]+)(?:[/?#]|$)/i.exec(value);
  if (!match) return false;
  const host = match[1].toLowerCase();
  return host === 'islamhouse.com' || host.endsWith('.islamhouse.com');
}

// The in-app reader shows nothing but a PDF file from those hosts.
export function isBookFileUrl(value: unknown): value is string {
  return isIslamHouseUrl(value) && /\.pdf$/i.test(value.split(/[?#]/)[0]);
}
