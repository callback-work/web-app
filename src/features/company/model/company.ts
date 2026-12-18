import type { AppStatus, Application, Vacancy } from '@/shared/model/types';
import { firstSent, wasSent } from '@/features/tracker/model/useTracker';
import { lines, type Debrief } from '@/features/events/model/debrief';
import type { Target } from '@/features/targets/model/targets';

/** One company across the app: its jobs, the user's applications, interviews and direct moves. Matched by name. */
export const sameCompany = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
export const companyPath = (name: string) => `/company/${encodeURIComponent(name.trim())}`;

const STAGES: AppStatus[] = ['sent', 'viewed', 'test_task', 'invited', 'interview', 'offer'];
/** A reply is anything the company decided; «viewed» is hh telling us they opened it, not an answer. */
const ANSWER: AppStatus[] = ['test_task', 'invited', 'interview', 'offer', 'rejected'];
const DAY = 86_400_000;

export interface CompanyStats {
  applied: number;
  answered: number;
  /** Days from sending to the first answer, averaged over the applications that got one. */
  waitDays?: number;
  /** The furthest stage reached in any application, rejected ones included: «дошли до собеседования, потом отказ». */
  furthest?: AppStatus;
  offers: number;
  rejects: number;
  active: number;
  /** Questions from interview debriefs, so the summary can say what they ask. */
  asked: string[];
}

export function companyStats(apps: Application[], debriefs: Debrief[]): CompanyStats {
  const sent = apps.filter(wasSent);
  const waits = sent.flatMap((a) => {
    const from = firstSent(a);
    const ans = a.history.find((h) => ANSWER.includes(h.status));
    return from && ans ? [Math.max(0, (new Date(ans.at).getTime() - new Date(from).getTime()) / DAY)] : [];
  });
  const reached = sent.flatMap((a) => a.history.map((h) => STAGES.indexOf(h.status))).filter((i) => i >= 0);
  const ids = new Set(apps.map((a) => a.id));
  return {
    applied: sent.length,
    answered: waits.length,
    waitDays: waits.length ? Math.round(waits.reduce((s, x) => s + x, 0) / waits.length) : undefined,
    furthest: reached.length ? STAGES[Math.max(...reached)] : undefined,
    offers: sent.filter((a) => a.status === 'offer').length,
    rejects: sent.filter((a) => a.status === 'rejected').length,
    active: sent.filter((a) => !a.archived && a.status !== 'rejected' && a.status !== 'offer').length,
    asked: debriefs.filter((d) => ids.has(d.appId)).flatMap((d) => lines(d.asked)).slice(0, 3),
  };
}

export type MomentKind = 'status' | 'debrief' | 'message' | 'reply' | 'target';
export interface Moment { at: string; kind: MomentKind; status?: AppStatus; title: string; quote?: string; appId?: string; source?: string }

/** Everything that happened with this company, newest first: statuses of every application, debriefs, messages to people. */
export function companyMoments(apps: Application[], debriefs: Debrief[], target: Target | undefined): Moment[] {
  const out: Moment[] = [];
  for (const a of apps) {
    for (const h of a.history) out.push({ at: h.at, kind: 'status', status: h.status, title: a.title, quote: h.quote, appId: a.id, source: h.source });
    const d = debriefs.find((x) => x.appId === a.id);
    if (d) out.push({ at: d.at, kind: 'debrief', title: a.title, quote: lines(d.stuck)[0], appId: a.id, source: d.how });
  }
  if (target) {
    out.push({ at: target.addedAt, kind: 'target', title: target.tier });
    for (const p of target.people) {
      if (p.writtenAt) out.push({ at: p.writtenAt, kind: 'message', title: p.name });
      if (p.repliedAt) out.push({ at: p.repliedAt, kind: 'reply', title: p.name });
    }
  }
  return out.filter((m) => m.at).sort((a, b) => b.at.localeCompare(a.at));
}

/** What their jobs ask for, once each, with whether the user has it. */
export function companyAsks(vacancies: Vacancy[]): { text: string; has: boolean }[] {
  const seen = new Map<string, boolean>();
  for (const v of vacancies) {
    v.matched.forEach((m) => seen.set(m, true));
    v.gaps.forEach((g) => { if (!seen.has(g.text)) seen.set(g.text, false); });
  }
  return [...seen].map(([text, has]) => ({ text, has }));
}
