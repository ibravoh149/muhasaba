import { I18nManager } from 'react-native';

// Ionicons don't mirror themselves, so a "back" chevron would point forward in Arabic.
export const flipInRtl = I18nManager.isRTL ? { transform: [{ scaleX: -1 }] } : undefined;

// Keeps a name in another script from reordering the sentence around it.
export const isolated = (text: string) => `\u2068${text}\u2069`;

// A phone number reads left to right in every language; in Arabic text its parts would swap.
export const ltr = (text: string) => `\u2066${text}\u2069`;
