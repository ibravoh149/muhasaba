import { getLocales } from 'expo-localization';

export const ALMS_KINDS = ['money', 'food', 'clothes', 'time', 'other'] as const;
export type AlmsKind = (typeof ALMS_KINDS)[number];
export type Period = 'week' | 'month';

export const ALMS_AMOUNT_MAX = 1_000_000_000;
export const ALMS_RECIPIENTS_MAX = 30;
export const COUNT_MAX: Record<Period, number> = { week: 7, month: 31 };

export function deviceCurrency(): string {
  const code = getLocales()[0]?.currencyCode;
  return code && /^[A-Z]{3}$/.test(code) ? code : 'USD';
}

export function money(amount: number, currency: string | null | undefined, language: string): string {
  try {
    return new Intl.NumberFormat(language, {
      style: 'currency',
      currency: currency ?? 'USD',
      maximumFractionDigits: Number.isInteger(amount) ? 0 : 2,
      currencyDisplay: 'narrowSymbol',
    }).format(amount);
  } catch {
    return `${amount} ${currency ?? ''}`.trim();
  }
}

/** A typed amount as a number, or null when it is empty or not an amount. */
export function parseAmount(text: string): number | null {
  const ascii = text
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/\u066B/g, '.')
    .replace(/[\s\u066C]/g, '');
  // A lone comma before one or two last digits is a decimal comma ("12,50"); other commas group thousands.
  const cleaned = /^\d+,\d{1,2}$/.test(ascii) ? ascii.replace(',', '.') : ascii.replace(/(\d),(?=\d{3}(\D|$))/g, '$1');
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  const value = Number(cleaned);
  return value > 0 && value <= ALMS_AMOUNT_MAX ? value : null;
}

export function isCountGoal(config: Record<string, unknown> | undefined): boolean {
  return config?.frequency === 'count';
}
