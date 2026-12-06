import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import hy from './hy.json';
import ru from './ru.json';
import { setFormatLanguage } from '../lib/format';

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

  // Date helpers read the active language from here (see lib/format.js).
  setFormatLanguage(language);

  const value = useMemo(() => ({
    language,
    changeLanguage(code) {
      if (supported(code)) setLanguage(code);
    },
    t(message, values) {
      if (typeof message !== 'string') return message;
      const dictionary = dictionaries[language];
      if (dictionary && Object.hasOwn(dictionary, message)) {
        const translated = dictionary[message];
        return values ? translated.replace(/\{(\w+)\}/g, (token, key) => values[key] ?? token) : translated;
      }
      // Sample-data sentences such as 'Sent "Docker" for review' or '48 new sign-ups today':
      // look them up as a pattern with the quoted title and the first number taken out.
      if (dictionary && /"|\d/.test(message)) {
        let title;
        let count;
        const key = message
          .replace(/"([^"]*)"/, (_, x) => { title = x; return '"{title}"'; })
          .replace(/\d+/, (n) => { count = n; return '{count}'; });
        if (Object.hasOwn(dictionary, key)) return dictionary[key].replace('{title}', title).replace('{count}', count);
      }
      return values ? message.replace(/\{(\w+)\}/g, (token, key) => values[key] ?? token) : message;
    },
  }), [language]);

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  return useContext(LanguageContext);
}
