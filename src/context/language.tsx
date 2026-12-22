import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { I18nManager } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { reloadAppAsync } from 'expo';
import * as Localization from 'expo-localization';

import i18n, {
  isSupportedLanguage,
  RTL_LANGUAGES,
  SupportedLanguage,
} from '@/i18n';

const LANGUAGE_KEY = 'app_language';
const DIRECTION_RELOAD_KEY = 'app_direction_reload';
export const RETURN_TO_SETTINGS_KEY = 'app_return_to_settings';

type LanguageContextValue = {
  language: SupportedLanguage;
  languageLoaded: boolean;
  /** Resolves true when the app is reloading to show a new layout direction. */
  setLanguage: (lang: SupportedLanguage) => Promise<boolean>;
};

const LanguageContext = createContext<LanguageContextValue | null>(null);

function resolveDeviceLanguage(): SupportedLanguage {
  const locales = Localization.getLocales();
  for (const locale of locales) {
    const code = locale.languageCode ?? '';
    if (isSupportedLanguage(code)) return code;
  }
  return 'en';
}

async function applyLanguage(lang: SupportedLanguage) {
  await i18n.changeLanguage(lang);

  const shouldBeRTL = RTL_LANGUAGES.includes(lang);
  if (I18nManager.isRTL === shouldBeRTL) {
    await AsyncStorage.removeItem(DIRECTION_RELOAD_KEY);
    return false;
  }
  I18nManager.allowRTL(shouldBeRTL);
  I18nManager.forceRTL(shouldBeRTL);
  // The new direction only shows after a reload. One try per direction, so a phone that
  // does not pick it up on reload cannot loop.
  const wanted = shouldBeRTL ? 'rtl' : 'ltr';
  if ((await AsyncStorage.getItem(DIRECTION_RELOAD_KEY)) === wanted) return false;
  await AsyncStorage.setItem(DIRECTION_RELOAD_KEY, wanted);
  await reloadAppAsync('Layout direction changed');
  return true;
}

export function LanguageProvider({ children }: Readonly<{ children: React.ReactNode }>) {
  const [language, setLanguage] = useState<SupportedLanguage>('en');
  const [languageLoaded, setLanguageLoaded] = useState(false);

  useEffect(() => {
    async function init() {
      const stored = await AsyncStorage.getItem(LANGUAGE_KEY);
      const resolved = isSupportedLanguage(stored ?? '') ? (stored as SupportedLanguage) : resolveDeviceLanguage();
      await applyLanguage(resolved);
      setLanguage(resolved);
      setLanguageLoaded(true);
    }
    init();
  }, []);

  const value = useMemo<LanguageContextValue>(
    () => ({
      language,
      languageLoaded,
      setLanguage: async (lang) => {
        await AsyncStorage.setItem(LANGUAGE_KEY, lang);
        const reloading = await applyLanguage(lang);
        setLanguage(lang);
        return reloading;
      },
    }),
    [language, languageLoaded],
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error('useLanguage must be used within LanguageProvider');
  return ctx;
}

export { LANGUAGE_LABELS,SUPPORTED_LANGUAGES } from '@/i18n';
export type { SupportedLanguage };
