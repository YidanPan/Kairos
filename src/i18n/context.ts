import { createContext, useContext } from 'react';
import { createI18n } from './core.js';
import type { LanguagePreference } from './core.js';

type LanguageContext = ReturnType<typeof createI18n> & {
  preference: LanguagePreference;
  changePreference: (preference: LanguagePreference) => Promise<void>;
};

export const languageContext = createContext<LanguageContext>({
  ...createI18n('en-US'), preference: 'system', changePreference: async () => {},
});

export const useI18n = () => useContext(languageContext);
