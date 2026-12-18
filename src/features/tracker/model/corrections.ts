import { createStore, useStore } from '@/shared/lib/store';
import type { AppStatus } from '@/shared/model/types';
import { anonymize, logSend } from '@/features/privacy/model/outbox';

export interface Correction {
  at: string;
  company: string;
  was: AppStatus;
  now: AppStatus | 'none';
  quote?: string;
  shared?: boolean;
}

export const RULES_VERSION = '2026.12';

export const correctionsStore = createStore<{ list: Correction[] }>({ list: [] }, 'corrections');
export const useCorrections = () => useStore(correctionsStore, (s) => s.list);

export function reportMistake(c: Omit<Correction, 'at'>) {
  correctionsStore.set((s) => ({ list: [...s.list, { ...c, at: new Date().toISOString() }] }));
  const quote = c.shared && c.quote ? anonymize(c.quote) : undefined;
  logSend({
    kind: 'corrections',
    to: { name: 'Callback' },
    removed: quote?.removed ?? [],
    vars: { company: c.company },
    sent: [`Было: ${c.was}, стало: ${c.now}`, quote && `Письмо: ${quote.text}`]
      .filter(Boolean)
      .join('. '),
  });
}

export const removeRule = (at: string) =>
  correctionsStore.set((s) => ({ list: s.list.filter((c) => c.at !== at) }));

export const sentenceOf = (quote: string) =>
  quote
    .replaceAll(/[«»"“”]/g, '')
    .split(/[.!?]/)
    .map((x) => x.trim())
    .toSorted((a, b) => b.length - a.length)[0]
    ?.slice(0, 80) ?? '';
export const phraseOf = (quote: string) => sentenceOf(quote).toLowerCase();

export function ruleFor(
  text: string,
  list = correctionsStore.get().list,
): (Correction & { now: AppStatus }) | undefined {
  const t = text.replaceAll(/[«»"“”]/g, '').toLowerCase();
  return list
    .toReversed()
    .find(
      (c): c is Correction & { now: AppStatus } =>
        c.quote !== undefined &&
        c.now !== 'none' &&
        phraseOf(c.quote).length >= 12 &&
        t.includes(phraseOf(c.quote)),
    );
}
