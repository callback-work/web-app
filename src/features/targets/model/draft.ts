import type { TFunction } from 'i18next';
import type { Person } from './targets';

/**
 * F-20: a personal message, short and specific. One fact from career memory instead of a list of skills,
 * one clear ask. The user edits it before sending; Callback never sends it.
 */
/** «Писал запросы» after a colon reads «писал запросы»; «SQL-отчёты» keeps its capitals. */
const midSentence = (s: string) => (/^\p{Lu}\p{Ll}/u.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : s);

export function draftMessage(t: TFunction, p: Person, d: { company: string; role: string; fact?: string; job?: string }) {
  const first = p.name.split(/\s+/)[0] || p.name;
  const key = p.kind === 'friend' ? 'draft.friend' : 'draft.hiring';
  return t(key, {
    name: first, company: d.company, role: d.role,
    fact: d.fact ? t('draft.fact', { fact: midSentence(d.fact.replace(/[.\s]+$/, '')) }) : '',
    ask: d.job ? t('draft.askJob', { job: d.job }) : t('draft.askAny'),
  }).replace(/\n{3,}/g, '\n\n');
}
