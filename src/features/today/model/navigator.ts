import type { Application, Vacancy } from '@/shared/model/types';
import { firstSent, wasSent } from '@/features/tracker/model/useTracker';
import { WEEK_PLAN, weekStats } from './useToday';
import type { Pace } from '@/features/profile/model/store';

const DAY = 86_400_000;

export type Advice =
  | { kind: 'few'; sent: number; plan: number }
  | { kind: 'late'; days: number }
  | { kind: 'lowFit'; low: number; of: number }
  | { kind: 'stall'; days: number }
  | { kind: 'overload'; interviews: number }
  | {
      kind: 'unseen' | 'noInvite' | 'afterInterview' | 'gap';
      n: number;
      of: number;
      skill?: string;
    };

const median = (xs: number[]) => {
  const s = xs.toSorted((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
};

export function advise(
  apps: Application[],
  vacancies: Vacancy[],
  pace: Pace,
  now = new Date(),
): Advice[] {
  const out: Advice[] = [];
  const active = apps.filter((a) => !a.archived && wasSent(a));
  const recent = apps
    .flatMap((a) => {
      const at = firstSent(a);
      return at == null ? [] : [{ a, at: new Date(at).getTime() }];
    })
    .toSorted((x, y) => y.at - x.at)
    .slice(0, 10);
  const vacancyOf = (a: Application) => vacancies.find((v) => v.id === a.vacancyId);

  const soon = active.filter(
    (a) =>
      a.interview?.at &&
      new Date(a.interview.at).getTime() - now.getTime() < 7 * DAY &&
      new Date(a.interview.at) > now,
  );
  if (soon.length >= 3) {
    return [{ kind: 'overload', interviews: soon.length }];
  }

  const last = Math.max(0, ...apps.flatMap((a) => a.history.map((h) => new Date(h.at).getTime())));
  const quiet = Math.floor((now.getTime() - last) / DAY);
  if (apps.length > 0 && quiet >= 7) {
    out.push({ kind: 'stall', days: quiet });
  }

  const weekday = (now.getDay() + 6) % 7;
  const plan = WEEK_PLAN[pace];
  const sent = weekStats(apps, now).sent;
  if (weekday >= 2 && weekday <= 4 && sent < Math.floor((plan * weekday) / 5) - 1) {
    out.push({ kind: 'few', sent, plan });
  }

  const delays = recent
    .map(({ a, at }) => {
      const v = vacancyOf(a);
      return v ? (at - new Date(v.postedAt).getTime()) / DAY : null;
    })
    .filter((x): x is number => x != null);
  if (delays.length >= 3 && median(delays) > 5) {
    out.push({ kind: 'late', days: Math.round(median(delays)) });
  }

  const scored = recent.map(({ a }) => vacancyOf(a)).filter((v): v is Vacancy => v !== undefined);
  const low = scored.filter((v) => v.score < 60).length;
  if (scored.length >= 3 && low / scored.length >= 0.4) {
    out.push({ kind: 'lowFit', low, of: scored.length });
  }

  return out;
}
