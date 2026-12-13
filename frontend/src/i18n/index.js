import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

import en from './locales/en.json';
import te from './locales/te.json';
import hi from './locales/hi.json';
import kn from './locales/kn.json';
import ta from './locales/ta.json';
import mr from './locales/mr.json';

export const LANGUAGE_STORAGE_KEY = 'sn27_language';

export const SUPPORTED_LANGUAGES = [
  { code: 'en', label: 'English', nativeLabel: 'English', shortLabel: 'EN' },
  { code: 'te', label: 'Telugu', nativeLabel: 'తెలుగు', shortLabel: 'తె' },
  { code: 'hi', label: 'Hindi', nativeLabel: 'हिन्दी', shortLabel: 'हि' },
  { code: 'kn', label: 'Kannada', nativeLabel: 'ಕನ್ನಡ', shortLabel: 'ಕ' },
  { code: 'ta', label: 'Tamil', nativeLabel: 'தமிழ்', shortLabel: 'த' },
  { code: 'mr', label: 'Marathi', nativeLabel: 'मराठी', shortLabel: 'म' },
];

export const VALID_LANGUAGE_CODES = SUPPORTED_LANGUAGES.map((l) => l.code);

const getInitialLanguage = () => {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const saved = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
      if (saved && VALID_LANGUAGE_CODES.includes(saved)) {
        return saved;
      }
    }
  } catch {
    // Ignore storage access failures in restricted environments.
  }
  return 'en';
};

const syncHtmlLanguage = (lng) => {
  const safeLng = VALID_LANGUAGE_CODES.includes(lng) ? lng : 'en';
  if (typeof document !== 'undefined' && document.documentElement) {
    document.documentElement.setAttribute('lang', safeLng);
  }
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(LANGUAGE_STORAGE_KEY, safeLng);
    }
  } catch {
    // Ignore storage write failures.
  }
};

const initialLanguage = getInitialLanguage();

i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en },
    te: { translation: te },
    hi: { translation: hi },
    kn: { translation: kn },
    ta: { translation: ta },
    mr: { translation: mr },
  },
  lng: initialLanguage,
  fallbackLng: 'en',
  supportedLngs: VALID_LANGUAGE_CODES,
  interpolation: {
    escapeValue: false,
  },
  react: {
    useSuspense: false,
  },
});

syncHtmlLanguage(initialLanguage);

i18n.on('languageChanged', (lng) => {
  syncHtmlLanguage(lng);
});

export default i18n;
