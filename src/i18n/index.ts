import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import bn from './locales/bn.json';
import en from './locales/en.json';
import gu from './locales/gu.json';
import hi from './locales/hi.json';
import mr from './locales/mr.json';
import pa from './locales/pa.json';
import ta from './locales/ta.json';
import te from './locales/te.json';

export type SupportedLang = 'en' | 'hi' | 'mr' | 'bn' | 'ta' | 'te' | 'gu' | 'pa';

export interface LanguageOption {
  code: SupportedLang;
  label: string;
  nativeLabel: string;
  speechLocale: string;
}

export const SUPPORTED_LANGUAGES: readonly LanguageOption[] = [
  { code: 'en', label: 'English', nativeLabel: 'English', speechLocale: 'en-IN' },
  { code: 'hi', label: 'Hindi', nativeLabel: 'हिन्दी', speechLocale: 'hi-IN' },
  { code: 'mr', label: 'Marathi', nativeLabel: 'मराठी', speechLocale: 'mr-IN' },
  { code: 'bn', label: 'Bengali', nativeLabel: 'বাংলা', speechLocale: 'bn-IN' },
  { code: 'ta', label: 'Tamil', nativeLabel: 'தமிழ்', speechLocale: 'ta-IN' },
  { code: 'te', label: 'Telugu', nativeLabel: 'తెలుగు', speechLocale: 'te-IN' },
  { code: 'gu', label: 'Gujarati', nativeLabel: 'ગુજરાતી', speechLocale: 'gu-IN' },
  { code: 'pa', label: 'Punjabi', nativeLabel: 'ਪੰਜਾਬੀ', speechLocale: 'pa-IN' },
] as const;

export const LANG_STORAGE_KEY = 'schemesaathi_lang_v1';

const SUPPORTED_CODES = new Set<string>(SUPPORTED_LANGUAGES.map((l) => l.code));

function detectInitialLanguage(): SupportedLang {
  try {
    const saved = localStorage.getItem(LANG_STORAGE_KEY);
    if (saved && SUPPORTED_CODES.has(saved)) {
      return saved as SupportedLang;
    }
    if (typeof navigator !== 'undefined') {
      const candidates = navigator.languages?.length
        ? navigator.languages
        : [navigator.language];
      for (const candidate of candidates) {
        const prefix = candidate?.split('-')[0]?.toLowerCase();
        if (prefix && SUPPORTED_CODES.has(prefix)) {
          return prefix as SupportedLang;
        }
      }
    }
  } catch {
    // Ignore storage / navigator issues
  }
  return 'en';
}

export function getSpeechLocaleForLang(lang: string): string {
  const match = SUPPORTED_LANGUAGES.find((item) => item.code === lang);
  return match?.speechLocale ?? 'en-IN';
}

const initialLang = detectInitialLanguage();

void i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en },
    hi: { translation: hi },
    mr: { translation: mr },
    bn: { translation: bn },
    ta: { translation: ta },
    te: { translation: te },
    gu: { translation: gu },
    pa: { translation: pa },
  },
  lng: initialLang,
  fallbackLng: 'en',
  interpolation: {
    escapeValue: false,
  },
});

if (typeof document !== 'undefined') {
  document.documentElement.lang = initialLang;
}

i18n.on('languageChanged', (lng) => {
  try {
    if (SUPPORTED_CODES.has(lng)) {
      localStorage.setItem(LANG_STORAGE_KEY, lng);
    }
  } catch {
    // Ignore storage issues
  }
  if (typeof document !== 'undefined') {
    document.documentElement.lang = lng;
  }
});

export default i18n;
