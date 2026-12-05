import { enUS } from './en-US.js';
import { zhCN } from './zh-CN.js';

export const locales = ['en-US', 'zh-CN'] as const;
export type Locale = typeof locales[number];
export type LanguagePreference = 'system' | Locale;
export type Key = keyof typeof enUS;

type Plurals = { other: string } & Partial<Record<Intl.LDMLPluralRule, string>>;
export type Message = string | Plurals;
type Catalog = Record<Key, Message>;
type Values = Record<string, string | number>;
const catalogs: Record<Locale, Catalog> = { 'en-US': enUS, 'zh-CN': zhCN };

export function detectLocale(tag?: string | null): Locale {
  const language = tag?.trim().toLowerCase().split(/[-_]/)[0];
  return language === 'zh' ? 'zh-CN' : 'en-US';
}

export function readPreference(value: unknown): LanguagePreference {
  return locales.includes(value as Locale) ? value as Locale : 'system';
}

export function resolveLocale(preference: LanguagePreference, systemTag?: string | null): Locale {
  return preference === 'system' ? detectLocale(systemTag) : preference;
}

export interface PreferenceStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

const preferenceKey = 'kairos.language';

export function browserLanguage(storage: PreferenceStorage, systemTag: string, next?: LanguagePreference) {
  if (next !== undefined) storage.setItem(preferenceKey, next);
  const preference = next ?? readPreference(storage.getItem(preferenceKey));
  return { preference, locale: resolveLocale(preference, systemTag) };
}

function localDate(value: string) {
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(0);
  date.setFullYear(year, month - 1, day);
  date.setHours(12, 0, 0, 0);
  return date;
}

export function createI18n(locale: Locale, catalog: Partial<Catalog> = catalogs[locale]) {
  const numberFormat = new Intl.NumberFormat(locale);
  const plural = new Intl.PluralRules(locale);
  const fallbackPlural = new Intl.PluralRules('en-US');
  const dateFormatters = new Map<string, Intl.DateTimeFormat>();
  function formatDate(date: Date | number, options: Intl.DateTimeFormatOptions) {
    if (Number.isNaN(Number(date))) return '';
    const key = JSON.stringify(options);
    let formatter = dateFormatters.get(key);
    if (!formatter) {
      formatter = new Intl.DateTimeFormat(locale, options);
      dateFormatters.set(key, formatter);
    }
    return formatter.format(date);
  }

  function t(key: Key, values: Values = {}): string {
    const translation = Object.hasOwn(catalog, key) ? catalog[key] : undefined;
    const fallback = Object.hasOwn(enUS, key) ? enUS[key] : undefined;
    const message: Message = translation ?? fallback ?? key;
    const rule = translation === undefined ? fallbackPlural : plural;
    const template = typeof message === 'string' ? message
      : message[rule.select(Number(values.count))] ?? message.other;
    return template.replace(/\{(\w+)\}/g, (placeholder, name: string) => {
      const value = values[name];
      return typeof value === 'number' ? numberFormat.format(value) : value ?? placeholder;
    });
  }

  return {
    locale, t,
    number(value: number, options?: Intl.NumberFormatOptions) {
      return options ? new Intl.NumberFormat(locale, options).format(value) : numberFormat.format(value);
    },
    date: formatDate,
    calendar(value: string, options: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' }) {
      return formatDate(localDate(value), options);
    },
    time(value: string) {
      const [hour, minute] = value.split(':').map(Number);
      return formatDate(new Date(Date.UTC(2000, 0, 1, hour, minute)), {
        hour: 'numeric', minute: '2-digit', timeZone: 'UTC',
      });
    },
    weekday(index: number, style: 'short' | 'long' = 'short') {
      return formatDate(new Date(Date.UTC(2024, 0, 1 + index)), { weekday: style, timeZone: 'UTC' });
    },
  };
}
