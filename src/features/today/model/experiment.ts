import { createStore, useStore } from '@/shared/lib/store';
import type { Application, Vacancy } from '@/shared/model/types';
import { firstSent, wasSent } from '@/features/tracker/model/useTracker';
import type { Session } from '@/features/adaptation/model/store';
import type { Debrief } from '@/features/events/model/debrief';
import { called, interviewed, seen, type DiagKind } from './diagnosis';

/**
 * F-55: the experiment of the week. One change for seven days, measured on the user's own applications against
 * the four weeks before. With a handful of applications this is a hint, not proof, and the result says so.
 */
export type ExpKind = 'adaptAll' | 'topFit' | 'prepEach' | 'closeGap';
export const EXPERIMENT_FOR: Record<DiagKind, ExpKind> = { unseen: 'adaptAll', noInvite: 'topFit', afterInterview: 'prepEach', gap: 'closeGap' };
export const EXP_DAYS = 7;
const DAY = 86_400_000;

export interface Experiment { kind: ExpKind; diag: DiagKind; skill?: string; startedAt: string; days: number }
export interface Rate { n: number; of: number }
export type Verdict = 'better' | 'same' | 'worse' | 'few' | 'done' | 'notYet';
export interface PastExperiment extends Experiment { verdict: Verdict; endedAt: string }

const store = createStore<{ current?: Experiment; past: PastExperiment[] }>({ past: [] }, 'experiment');
export const useExperiment = () => useStore(store, (s) => s.current);
export const usePastExperiments = () => useStore(store, (s) => s.past);
export const startExperiment = (diag: DiagKind, skill?: string) =>
  store.set((s) => ({ ...s, current: { kind: EXPERIMENT_FOR[diag], diag, skill, startedAt: new Date().toISOString(), days: EXP_DAYS } }));
export const extendExperiment = () => store.set((s) => (s.current ? { ...s, current: { ...s.current, days: s.current.days + EXP_DAYS } } : s));
export const endExperiment = (verdict: Verdict) =>
  store.set((s) => (s.current ? { current: undefined, past: [{ ...s.current, verdict, endedAt: new Date().toISOString() }, ...s.past].slice(0, 10) } : s));

export const endsAt = (e: Experiment) => new Date(e.startedAt).getTime() + e.days * DAY;
export const isOver = (e: Experiment, now = Date.now()) => now >= endsAt(e);
export const dayOf = (e: Experiment, now = Date.now()) => Math.min(e.days, Math.floor((now - new Date(e.startedAt).getTime()) / DAY) + 1);

const sentIn = (apps: Application[], from: number, to: number) =>
  apps.filter((a) => wasSent(a) && new Date(firstSent(a)!).getTime() >= from && new Date(firstSent(a)!).getTime() < to);

/** The rate the experiment tries to move, for applications sent in a window. */
export function rate(diag: DiagKind, apps: Application[]): Rate {
  switch (diag) {
    case 'unseen': return { n: apps.filter(seen).length, of: apps.length };
    case 'noInvite': { const s = apps.filter(seen); return { n: s.filter(called).length, of: s.length }; }
    case 'afterInterview': { const i = apps.filter(interviewed); return { n: i.filter((a) => a.status !== 'rejected').length, of: i.length }; }
    case 'gap': return { n: 0, of: 0 };
  }
}

/** Did the user actually do it? A result means nothing if the change wasn't made. */
export function adherence(e: Experiment, apps: Application[], ctx: { sessions: Record<string, Session>; vacancies: Vacancy[]; debriefs: Debrief[] }): Rate {
  const from = new Date(e.startedAt).getTime();
  const during = sentIn(apps, from, endsAt(e));
  switch (e.kind) {
    case 'adaptAll': return { n: during.filter((a) => a.vacancyId && ctx.sessions[a.vacancyId]?.exportedAt).length, of: during.length };
    case 'topFit': return { n: during.filter((a) => (ctx.vacancies.find((v) => v.id === a.vacancyId)?.score ?? 0) >= 70).length, of: during.length };
    case 'prepEach': {
      const inter = apps.filter((a) => a.interview?.at && new Date(a.interview.at).getTime() >= from && new Date(a.interview.at).getTime() < Date.now());
      return { n: inter.filter((a) => ctx.debriefs.some((d) => d.appId === a.id)).length, of: inter.length };
    }
    case 'closeGap': return { n: 0, of: 0 };
  }
}

export interface Outcome { before: Rate; during: Rate; verdict: Verdict }
/** Before: the four weeks before the start. During: what was sent in the experiment's days. */
export function outcome(e: Experiment, apps: Application[], gapClosed: boolean, now = Date.now()): Outcome {
  const from = new Date(e.startedAt).getTime();
  const before = rate(e.diag, sentIn(apps, from - 28 * DAY, from));
  const during = rate(e.diag, sentIn(apps, from, endsAt(e)));
  if (e.kind === 'closeGap') return { before, during, verdict: gapClosed ? 'done' : now >= endsAt(e) ? 'same' : 'notYet' };
  if (now < endsAt(e)) return { before, during, verdict: 'notYet' };
  if (during.of < 4) return { before, during, verdict: 'few' };
  const a = before.of ? before.n / before.of : 0;
  const b = during.n / during.of;
  // Ten points either way: smaller moves on a dozen applications are chance.
  return { before, during, verdict: b - a >= 0.1 ? 'better' : a - b >= 0.1 ? 'worse' : 'same' };
}
