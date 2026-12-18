import i18next, { type Resource } from 'i18next';
import { initReactI18next, useTranslation } from 'react-i18next';
import { readStored, writeStored } from '@/shared/lib/storage';

export type Locale = 'ru' | 'en';
export const LOCALES: Locale[] = ['ru', 'en'];

/** One namespace per feature: `features/<name>/constants/i18n.ts` exports this shape. */
export interface Messages {
  ns: string;
  ru: Record<string, unknown>;
  en: Record<string, unknown>;
}

function detect(): Locale {
  const saved = readStored<Locale | null>('locale', null);
  if (saved && LOCALES.includes(saved)) return saved;
  // Callback is a Russian product: Russian by default, English is a choice in Settings.
  return 'ru';
}

export function initI18n(bundles: Messages[]) {
  const resources: Resource = { ru: {}, en: {} };
  for (const b of bundles) {
    resources.ru[b.ns] = b.ru;
    resources.en[b.ns] = b.en;
  }
  const lng = detect();
  void i18next.use(initReactI18next).init({
    resources,
    lng,
    fallbackLng: 'ru',
    defaultNS: 'common',
    interpolation: { escapeValue: false },
    returnNull: false,
  });
  syncDocument(lng);
  i18next.on('languageChanged', (l) => syncDocument(l as Locale));
  return i18next;
}

function syncDocument(l: Locale) {
  document.documentElement.lang = l;
}

export function setLocale(l: Locale) {
  writeStored('locale', l);
  void i18next.changeLanguage(l);
}

/** `useT('today')` gives `t` scoped to the feature namespace, with `common` as fallback. */
export function useT(ns: string) {
  return useTranslation([ns, 'common']);
}

export { i18next };
