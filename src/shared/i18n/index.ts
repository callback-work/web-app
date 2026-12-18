import i18next, { changeLanguage, use as addPlugin } from 'i18next';
import type { Resource } from 'i18next';
import { initReactI18next, useTranslation } from 'react-i18next';
import { readStored, writeStored } from '@/shared/lib/storage';

export type Locale = 'ru' | 'en';
export const LOCALES: Locale[] = ['ru', 'en'];

export interface Messages {
  ns: string;
  ru: Record<string, unknown>;
  en: Record<string, unknown>;
}

function detect(): Locale {
  const saved = readStored<Locale | null>('locale', null);
  if (saved && LOCALES.includes(saved)) {
    return saved;
  }
  return 'ru';
}

export function initI18n(bundles: Messages[]) {
  const resources: Resource = { ru: {}, en: {} };
  for (const b of bundles) {
    resources.ru[b.ns] = b.ru;
    resources.en[b.ns] = b.en;
  }
  const lng = detect();
  void addPlugin(initReactI18next).init({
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
  void changeLanguage(l);
}

export function useT(ns: string) {
  return useTranslation([ns, 'common']);
}

export { default as i18next } from 'i18next';
