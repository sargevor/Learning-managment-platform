import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import hy from './hy.json';
import ru from './ru.json';

export const LANGUAGES = [
  { code: 'en', name: 'English' },
  { code: 'hy', name: 'Հայերեն' },
  { code: 'ru', name: 'Русский' },
];

const STORAGE_KEY = 'learnspace-language';
const dictionaries = { hy, ru };
const LanguageContext = createContext(null);

function supported(code) {
  return LANGUAGES.some((language) => language.code === code);
}

function readLanguage() {
  try {
    const code = window.localStorage.getItem(STORAGE_KEY);
    if (supported(code)) return code;
  } catch {
    // The in-memory language still works when storage is unavailable.
  }
  return 'en';
}

export function LanguageProvider({ children }) {
  const [language, setLanguage] = useState(readLanguage);

  useEffect(() => {
    document.documentElement.lang = language;
    try {
      window.localStorage.setItem(STORAGE_KEY, language);
    } catch {
      // Persistence is optional when the browser blocks storage.
    }
  }, [language]);

  const value = useMemo(() => ({
    language,
    changeLanguage(code) {
      if (supported(code)) setLanguage(code);
    },
    t(message, values) {
      if (typeof message !== 'string') return message;
      const dictionary = dictionaries[language];
      const translated = dictionary && Object.hasOwn(dictionary, message) ? dictionary[message] : message;
      return values ? translated.replace(/\{(\w+)\}/g, (token, key) => values[key] ?? token) : translated;
    },
  }), [language]);

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  return useContext(LanguageContext);
}
