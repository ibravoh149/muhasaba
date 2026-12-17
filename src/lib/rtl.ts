import { I18nManager } from 'react-native';

// Ionicons don't mirror themselves, so a "back" chevron would point forward in Arabic.
export const flipInRtl = I18nManager.isRTL ? { transform: [{ scaleX: -1 }] } : undefined;
