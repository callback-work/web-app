import type { AppStatus, Application, Vacancy } from '@/shared/model/types';
import { firstSent, wasSent } from '@/features/tracker/model/useTracker';
import { lines } from '@/features/events/model/debrief';
import type { Debrief } from '@/features/events/model/debrief';
import type { Target } from '@/features/targets/model/targets';

export const sameCompany = (a: string, b: string) =>
  a.trim().toLowerCase() === b.trim().toLowerCase();
export const companyPath = (name: string) => `/company/${encodeURIComponent(name.trim())}`;

const STAGES: AppStatus[] = ['sent', 'viewed', 'test_task', 'invited', 'interview', 'offer'];
const ANSWER: AppStatus[] = ['test_task', 'invited', 'interview', 'offer', 'rejected'];
const DAY = 86_400_000;

export interface CompanyStats {
  applied: number;
  answered: number;
  waitDays?: number;
  furthest?: AppStatus;
  offers: number;
  rejects: number;
  active: number;
  asked: string[];
}

export function companyStats(apps: Application[], debriefs: Debrief[]): CompanyStats {
  const sent = apps.filter(wasSent);
  const waits = sent.flatMap((a) => {
    const from = firstSent(a);
    const ans = a.history.find((h) => ANSWER.includes(h.status));
    return from && ans
      ? [Math.max(0, (new Date(ans.at).getTime() - new Date(from).getTime()) / DAY)]
      : [];
  });
  const reached = sent
    .flatMap((a) => a.history.map((h) => STAGES.indexOf(h.status)))
    .filter((i) => i >= 0);
  const ids = new Set(apps.map((a) => a.id));
  return {
    applied: sent.length,
    answered: waits.length,
    waitDays:
      waits.length > 0 ? Math.round(waits.reduce((s, x) => s + x, 0) / waits.length) : undefined,
    furthest: reached.length > 0 ? STAGES[Math.max(...reached)] : undefined,
    offers: sent.filter((a) => a.status === 'offer').length,
    rejects: sent.filter((a) => a.status === 'rejected').length,
    active: sent.filter((a) => !a.archived && a.status !== 'rejected' && a.status !== 'offer')
      .length,
    asked: debriefs
      .filter((d) => ids.has(d.appId))
      .flatMap((d) => lines(d.asked))
      .slice(0, 3),
  };
}

export type MomentKind = 'status' | 'debrief' | 'message' | 'reply' | 'target';
export interface Moment {
  at: string;
  kind: MomentKind;
  status?: AppStatus;
  title: string;
  quote?: string;
  appId?: string;
  source?: string;
}

export function companyMoments(
  apps: Application[],
  debriefs: Debrief[],
  target: Target | undefined,
): Moment[] {
  const out: Moment[] = [];
  for (const a of apps) {
    for (const h of a.history) {
      out.push({
        at: h.at,
        kind: 'status',
        status: h.status,
        title: a.title,
        quote: h.quote,
        appId: a.id,
        source: h.source,
      });
    }
    const d = debriefs.find((x) => x.appId === a.id);
    if (d) {
      out.push({
        at: d.at,
        kind: 'debrief',
        title: a.title,
        quote: lines(d.stuck)[0],
        appId: a.id,
        source: d.how,
      });
    }
  }
  if (target) {
    out.push({ at: target.addedAt, kind: 'target', title: target.tier });
    for (const p of target.people) {
      if (p.writtenAt) {
        out.push({ at: p.writtenAt, kind: 'message', title: p.name });
      }
      if (p.repliedAt) {
        out.push({ at: p.repliedAt, kind: 'reply', title: p.name });
      }
    }
  }
  return out.filter((m) => m.at).toSorted((a, b) => b.at.localeCompare(a.at));
}

export function companyAsks(vacancies: Vacancy[]): Array<{ text: string; has: boolean }> {
  const seen = new Map<string, boolean>();
  for (const v of vacancies) {
    for (const m of v.matched) {
      seen.set(m, true);
    }
    for (const g of v.gaps) {
      if (!seen.has(g.text)) {
        seen.set(g.text, false);
      }
    }
  }
  return [...seen].map(([text, has]) => ({ text, has }));
}
