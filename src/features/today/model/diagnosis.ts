import type { AppStatus, Application, Vacancy } from '@/shared/model/types';
import { firstSent, wasSent } from '@/features/tracker/model/useTracker';
import { lines } from '@/features/events/model/debrief';
import type { Debrief } from '@/features/events/model/debrief';

export type DiagKind = 'unseen' | 'noInvite' | 'afterInterview' | 'gap';
export interface Diagnosis {
  kind: DiagKind;
  n: number;
  of: number;
  skill?: string;
}

const DAY = 86_400_000;
const SEEN: AppStatus[] = ['viewed', 'test_task', 'invited', 'interview', 'offer', 'rejected'];
const CALLED: AppStatus[] = ['test_task', 'invited', 'interview', 'offer'];
const reached = (a: Application, set: AppStatus[]) => a.history.some((h) => set.includes(h.status));
export const seen = (a: Application) => reached(a, SEEN);
export const called = (a: Application) => reached(a, CALLED);
export const interviewed = (a: Application) => reached(a, ['interview']);

export const mature = (apps: Application[], now = Date.now()) =>
  apps.filter((a) => {
    const sent = firstSent(a);
    return sent != null && now - new Date(sent).getTime() >= 7 * DAY;
  });

export function diagnose(
  apps: Application[],
  vacancies: Vacancy[],
  debriefs: Debrief[],
  { backed, now = Date.now() }: { backed: (skill: string) => boolean; now?: number },
): Diagnosis[] {
  const out: Diagnosis[] = [];
  const old = mature(apps, now);
  const looked = old.filter(seen);
  if (old.length >= 6 && looked.length / old.length < 0.3) {
    out.push({ kind: 'unseen', n: looked.length, of: old.length });
  } else if (looked.length >= 5 && looked.filter(called).length / looked.length < 0.2) {
    out.push({ kind: 'noInvite', n: looked.filter(called).length, of: looked.length });
  }
  const inter = apps.filter(interviewed);
  const lost = inter.filter((a) => a.status === 'rejected');
  if (lost.length >= 2 && !apps.some((a) => a.status === 'offer')) {
    out.push({ kind: 'afterInterview', n: lost.length, of: inter.length });
  }

  const count = new Map<string, number>();
  for (const a of apps.filter(wasSent)) {
    const v = vacancies.find((x) => x.id === a.vacancyId);
    for (const g of v?.gaps ?? []) {
      count.set(g.text, (count.get(g.text) ?? 0) + 1);
    }
  }
  for (const d of debriefs) {
    for (const s of lines(d.stuck)) {
      count.set(s, (count.get(s) ?? 0) + 1);
    }
  }
  const top = [...count]
    .filter(([s, n]) => n >= 3 && !backed(s))
    .toSorted((a, b) => b[1] - a[1])[0];
  if (top) {
    out.push({ kind: 'gap', n: top[1], of: apps.filter(wasSent).length, skill: top[0] });
  }
  return out;
}
