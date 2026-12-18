import type { AppStatus, Application, Vacancy } from '@/shared/model/types';
import { firstSent, wasSent } from '@/features/tracker/model/useTracker';
import { lines, type Debrief } from '@/features/events/model/debrief';

/**
 * F-55: Штурман v2. Where the funnel breaks, read from outcomes rather than behaviour:
 * nobody opens the resume, they open it but don't call, they call but say no after the interview, or the same skill is missing again and again.
 * Each finding comes with its numbers and one experiment to try for a week.
 */
export type DiagKind = 'unseen' | 'noInvite' | 'afterInterview' | 'gap';
export interface Diagnosis { kind: DiagKind; n: number; of: number; skill?: string }

const DAY = 86_400_000;
const SEEN: AppStatus[] = ['viewed', 'test_task', 'invited', 'interview', 'offer', 'rejected'];
const CALLED: AppStatus[] = ['test_task', 'invited', 'interview', 'offer'];
const reached = (a: Application, set: AppStatus[]) => a.history.some((h) => set.includes(h.status));
/** A rejection without a view still means they looked. */
export const seen = (a: Application) => reached(a, SEEN);
export const called = (a: Application) => reached(a, CALLED);
export const interviewed = (a: Application) => reached(a, ['interview']);

/** Only applications old enough to have an answer: a week after sending. Fresh ones would make every rate look bad. */
export const mature = (apps: Application[], now = Date.now()) =>
  apps.filter((a) => wasSent(a) && now - new Date(firstSent(a)!).getTime() >= 7 * DAY);

export function diagnose(apps: Application[], vacancies: Vacancy[], debriefs: Debrief[], backed: (skill: string) => boolean, now = Date.now()): Diagnosis[] {
  const out: Diagnosis[] = [];
  const old = mature(apps, now);
  const looked = old.filter(seen);
  // The earliest broken stage matters most: fixing interviews doesn't help if nobody opens the resume.
  if (old.length >= 6 && looked.length / old.length < 0.3) out.push({ kind: 'unseen', n: looked.length, of: old.length });
  else if (looked.length >= 5 && looked.filter(called).length / looked.length < 0.2) out.push({ kind: 'noInvite', n: looked.filter(called).length, of: looked.length });
  const inter = apps.filter(interviewed);
  const lost = inter.filter((a) => a.status === 'rejected');
  if (lost.length >= 2 && !apps.some((a) => a.status === 'offer')) out.push({ kind: 'afterInterview', n: lost.length, of: inter.length });

  // A gap that keeps coming back: in the jobs the user applied to, and in what was hard at interviews.
  const count = new Map<string, number>();
  for (const a of apps.filter(wasSent)) {
    const v = vacancies.find((x) => x.id === a.vacancyId);
    v?.gaps.forEach((g) => count.set(g.text, (count.get(g.text) ?? 0) + 1));
  }
  for (const d of debriefs) lines(d.stuck).forEach((s) => count.set(s, (count.get(s) ?? 0) + 1));
  const top = [...count].filter(([s, n]) => n >= 3 && !backed(s)).sort((a, b) => b[1] - a[1])[0];
  if (top) out.push({ kind: 'gap', n: top[1], of: apps.filter(wasSent).length, skill: top[0] });
  return out;
}
