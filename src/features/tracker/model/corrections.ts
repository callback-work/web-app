import { createStore, useStore } from '@/shared/lib/store';
import type { AppStatus } from '@/shared/model/types';
import { anonymize, logSend } from '@/features/privacy/model/outbox';

/**
 * F-48, F-38: what the user said the parser got wrong. Locally every correction with a letter becomes a rule for the
 * next letter like it. Only the two statuses and the company leave the device; the letter template goes only with
 * the user's consent, anonymised, and comes back to everyone in the next rule pack.
 */
export interface Correction { at: string; company: string; was: AppStatus; now: AppStatus | 'none'; quote?: string; shared?: boolean }

/** The shared rule pack this build carries. Demo value: there is no server to update it from yet. */
export const RULES_VERSION = '2026.12';

export const correctionsStore = createStore<{ list: Correction[] }>({ list: [] }, 'corrections');
export const useCorrections = () => useStore(correctionsStore, (s) => s.list);

export function reportMistake(c: Omit<Correction, 'at'>) {
  correctionsStore.set((s) => ({ list: [...s.list, { ...c, at: new Date().toISOString() }] }));
  const quote = c.shared && c.quote ? anonymize(c.quote) : undefined;
  logSend({ kind: 'corrections', to: { name: 'Callback' }, removed: quote?.removed ?? [], vars: { company: c.company },
    sent: [`Было: ${c.was}, стало: ${c.now}`, quote && `Письмо: ${quote.text}`].filter(Boolean).join('. ') });
}

export const removeRule = (at: string) => correctionsStore.set((s) => ({ list: s.list.filter((c) => c.at !== at) }));

/**
 * The phrase a rule looks for: the letter's longest sentence. Openers like «Спасибо за интерес» start almost every
 * letter and would misfire; the longest sentence is the one that says what happened.
 */
export const sentenceOf = (quote: string) =>
  quote.replace(/[«»"“”]/g, '').split(/[.!?]/).map((x) => x.trim()).sort((a, b) => b.length - a.length)[0]?.slice(0, 80) ?? '';
export const phraseOf = (quote: string) => sentenceOf(quote).toLowerCase();

/** The user's own rules win over the parser: the latest correction for a matching phrase. */
export function ruleFor(text: string, list = correctionsStore.get().list): (Correction & { now: AppStatus }) | undefined {
  const t = text.replace(/[«»"“”]/g, '').toLowerCase();
  return [...list].reverse().find((c): c is Correction & { now: AppStatus } => !!c.quote && c.now !== 'none' && phraseOf(c.quote).length >= 12 && t.includes(phraseOf(c.quote)));
}
