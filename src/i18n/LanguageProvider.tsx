import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { invoke, isTauri } from '@tauri-apps/api/core';
import { browserLanguage, createI18n, resolveLocale } from './core.js';
import type { LanguagePreference, Locale } from './core.js';
import { languageContext } from './context.js';

interface LanguageState { preference: LanguagePreference; locale: Locale }

function webLanguage(next?: LanguagePreference): LanguageState {
  try {
    return browserLanguage(window.localStorage, navigator.language, next);
  } catch (error) {
    if (next !== undefined) throw error;
    return { preference: 'system', locale: resolveLocale('system', navigator.language) };
  }
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const desktop = isTauri();
  const [state, setState] = useState<LanguageState | null>(() => desktop ? null : webLanguage());
  const generation = useRef(0);
  const saving = useRef(false);
  const locale = state?.locale ?? 'en-US';
  const i18n = useMemo(() => createI18n(locale), [locale]);

  useLayoutEffect(() => { document.documentElement.lang = locale; }, [locale]);

  useEffect(() => {
    let active = true;
    function apply(result: LanguageState, request: number) {
      if (active && request === generation.current) setState(result);
    }
    function refresh() {
      if (saving.current) return;
      const request = ++generation.current;
      if (!desktop) {
        apply(webLanguage(), request);
        return;
      }
      void invoke<LanguageState>('language_settings', { preference: null }).then(
        (result) => apply(result, request),
        (error: unknown) => {
          console.error('Kairos language:', error);
          if (active && request === generation.current) setState((previous) => previous ?? { preference: 'system', locale: resolveLocale('system', navigator.language) });
        },
      );
    }
    if (desktop) refresh();
    window.addEventListener('focus', refresh);
    window.addEventListener('languagechange', refresh);
    return () => {
      active = false;
      window.removeEventListener('focus', refresh);
      window.removeEventListener('languagechange', refresh);
    };
  }, [desktop]);

  async function changePreference(preference: LanguagePreference) {
    saving.current = true;
    generation.current += 1;
    try {
      const next = desktop
        ? await invoke<LanguageState>('language_settings', { preference })
        : webLanguage(preference);
      setState(next);
    } finally {
      saving.current = false;
    }
  }

  if (!state) return null;
  return <languageContext.Provider value={{ ...i18n, preference: state.preference, changePreference }}>
    {children}
  </languageContext.Provider>;
}
