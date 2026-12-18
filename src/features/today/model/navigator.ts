import type { Application, Vacancy } from '@/shared/model/types';
import { firstSent, wasSent } from '@/features/tracker/model/useTracker';
import { WEEK_PLAN, weekStats } from './useToday';
import type { Pace } from '@/features/profile/model/store';

const DAY = 86_400_000;

/**
 * F-19: Штурман v1, rules on behaviour that work from the first week. Every threshold is an assumption to check
 * on the pilot, so each advice says why and asks for one small step, never blames.
 */
export type Advice =
  | { kind: 'few'; sent: number; plan: number }
  | { kind: 'late'; days: number }
  | { kind: 'lowFit'; low: number; of: number }
  | { kind: 'stall'; days: number }
  | { kind: 'overload'; interviews: number }
  /** F-55: where the funnel breaks, from outcomes. */
  | { kind: 'unseen' | 'noInvite' | 'afterInterview' | 'gap'; n: number; of: number; skill?: string };

const median = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); return s[Math.floor(s.length / 2)]; };

export function advise(apps: Application[], vacancies: Vacancy[], pace: Pace, now = new Date()): Advice[] {
  const out: Advice[] = [];
  const active = apps.filter((a) => !a.archived && wasSent(a));
  const sentAt = (a: Application) => new Date(firstSent(a)!).getTime();
  const recent = apps.filter(wasSent).sort((a, b) => sentAt(b) - sentAt(a)).slice(0, 10);
  const vacancyOf = (a: Application) => vacancies.find((v) => v.id === a.vacancyId);

  // Overload first: when there is too much, the other rules would only add pressure.
  const soon = active.filter((a) => a.interview?.at && new Date(a.interview.at).getTime() - now.getTime() < 7 * DAY && new Date(a.interview.at) > now);
  if (soon.length >= 3) return [{ kind: 'overload', interviews: soon.length }];

  const last = Math.max(0, ...apps.flatMap((a) => a.history.map((h) => new Date(h.at).getTime())));
  const quiet = Math.floor((now.getTime() - last) / DAY);
  if (apps.length && quiet >= 7) out.push({ kind: 'stall', days: quiet });

  // From Wednesday: the week's plan against what is sent so far, with a day of slack.
  const weekday = (now.getDay() + 6) % 7;
  const plan = WEEK_PLAN[pace];
  const sent = weekStats(apps, now).sent;
  if (weekday >= 2 && weekday <= 4 && sent < Math.floor((plan * weekday) / 5) - 1) out.push({ kind: 'few', sent, plan });

  const delays = recent.map((a) => { const v = vacancyOf(a); return v ? (sentAt(a) - new Date(v.postedAt).getTime()) / DAY : null; }).filter((x): x is number => x != null);
  if (delays.length >= 3 && median(delays) > 5) out.push({ kind: 'late', days: Math.round(median(delays)) });

  const scored = recent.map(vacancyOf).filter((v): v is Vacancy => !!v);
  const low = scored.filter((v) => v.score < 60).length;
  if (scored.length >= 3 && low / scored.length >= 0.4) out.push({ kind: 'lowFit', low, of: scored.length });

  return out;
}
