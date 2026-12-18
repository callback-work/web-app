import { createStore, useStore } from '@/shared/lib/store';
import type { Application, NextKind, Vacancy } from '@/shared/model/types';
import { firstSent, groupApplications, nextKind } from '@/features/tracker/model/useTracker';
import type { Advice } from './navigator';
import { PACE_PLAN, saveProfile, useProfile } from '@/features/profile/model/store';
import type { Pace } from '@/features/profile/model/store';

export interface TodayState {
  hidden: Record<string, string[]>;
  pausedUntil?: string;
  planFor?: string;
}

export const todayStore = createStore<TodayState>({ hidden: {} }, 'today');
export const useTodayState = <S>(select: (s: TodayState) => S) => useStore(todayStore, select);

const dayKey = (d = new Date()) => d.toISOString().slice(0, 10);

export function hideTask(id: string) {
  todayStore.set((s) => ({
    ...s,
    hidden: { ...s.hidden, [dayKey()]: [...(s.hidden[dayKey()] ?? []), id] },
  }));
}
export function unhideTask(id: string) {
  todayStore.set((s) => ({
    ...s,
    hidden: { ...s.hidden, [dayKey()]: (s.hidden[dayKey()] ?? []).filter((x) => x !== id) },
  }));
}
export const setPause = (until?: string) => todayStore.set((s) => ({ ...s, pausedUntil: until }));
export function setPace(pace: Pace) {
  saveProfile({ pace });
  todayStore.set((s) => ({ ...s, planFor: undefined }));
}
export const usePace = () => useProfile((p) => p.pace);
export const acceptPlan = (monday: Date) =>
  todayStore.set((s) => ({ ...s, planFor: dayKey(monday) }));
export const planAccepted = (s: TodayState, monday: Date) => s.planFor === dayKey(monday);

export interface AppTask {
  id: string;
  kind: Exclude<NextKind, 'wait'>;
  app: Application;
}
export interface ApplyTask {
  id: string;
  kind: 'apply';
  vacancy: Vacancy;
  score: number;
  ready: boolean;
}
export interface AdviceTask {
  id: string;
  kind: 'advice';
  advice: Advice;
}
export type Task = AppTask | ApplyTask | AdviceTask;

const ORDER: Array<Task['kind']> = [
  'choose_time',
  'offer',
  'test',
  'confirm_reject',
  'prepare',
  'remind',
  'advice',
  'apply',
];

export function buildTasks(
  apps: Application[],
  hidden: string[],
  paused: boolean,
  {
    picks = [],
    silenceDays,
    advice = [],
  }: {
    picks?: Array<{ vacancy: Vacancy; score: number; ready?: boolean }>;
    silenceDays?: number;
    advice?: Advice[];
  } = {},
): Task[] {
  const g = groupApplications(apps);
  const pool = [...g.attention, ...g.interviews, ...g.waiting];
  const tasks: Task[] = pool
    .map((app): AppTask | null => {
      const kind = nextKind(app, silenceDays);
      if (!kind || kind === 'wait') {
        return null;
      }
      return { id: app.id, kind, app };
    })
    .filter((x): x is AppTask => x !== null)
    .filter(
      (x) => !paused || x.kind === 'prepare' || x.kind === 'test' || x.kind === 'choose_time',
    );
  if (!paused) {
    const first = advice.find((a) => !hidden.includes(`n:${a.kind}`));
    if (first) {
      tasks.push({ id: `n:${first.kind}`, kind: 'advice', advice: first });
    }
    if (first?.kind !== 'overload') {
      tasks.push(
        ...picks.map((p): ApplyTask => ({
          id: `v:${p.vacancy.id}`,
          kind: 'apply',
          ...p,
          ready: Boolean(p.ready),
        })),
      );
    }
  }
  return tasks
    .filter((t) => !hidden.includes(t.id))
    .toSorted((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind))
    .slice(0, 3);
}

const EMPTY: string[] = [];
export const todayHidden = (s: TodayState) => s.hidden[dayKey()] ?? EMPTY;

export function weekStats(apps: Application[], now = new Date()) {
  const start = new Date(now);
  start.setDate(now.getDate() - ((now.getDay() + 6) % 7));
  start.setHours(0, 0, 0, 0);
  const inWeek = (iso: string) => new Date(iso) >= start;
  const events = apps.flatMap((a) => a.history.map((h) => ({ ...h, app: a })));
  return {
    start,
    sent: apps.filter((a) => {
      const at = firstSent(a);
      return at != null && inWeek(at);
    }).length,
    replies: events.filter((e) => e.source === 'mail' && inWeek(e.at)).length,
    invites: events.filter(
      (e) => (e.status === 'invited' || e.status === 'interview') && inWeek(e.at),
    ).length,
    views: events.filter((e) => e.status === 'viewed' && inWeek(e.at)).length,
    rejects: events.filter((e) => e.status === 'rejected' && inWeek(e.at)).length,
  };
}

export const WEEK_PLAN = PACE_PLAN;

export type PlanDay = { date: Date } & (
  | { kind: 'apply'; count: number }
  | { kind: 'interview' | 'prep'; company: string }
  | { kind: 'review' | 'rest' }
);

export function weekPlan(apps: Application[], pace: Pace, weekStart: Date): PlanDay[] {
  const monday = new Date(weekStart);
  monday.setDate(monday.getDate() + 7);
  const days = Array.from({ length: 5 }, (_, i) => {
    const d = new Date(monday);
    d.setDate(d.getDate() + i);
    return d;
  });
  const sameDay = (x: Date, y: Date) => x.toDateString() === y.toDateString();
  const interviewOn = (d: Date) =>
    apps.find((a) => !a.archived && a.interview?.at && sameDay(new Date(a.interview.at), d));
  const plan: PlanDay[] = days.map((date, i) => {
    if (i === 4) {
      return { date, kind: 'review' };
    }
    const iv = interviewOn(date);
    if (iv) {
      return { date, kind: 'interview', company: iv.company };
    }
    const next = new Date(date);
    next.setDate(next.getDate() + 1);
    const tomorrow = interviewOn(next);
    if (tomorrow) {
      return { date, kind: 'prep', company: tomorrow.company };
    }
    return { date, kind: 'apply', count: 0 };
  });
  const free = plan.filter(
    (d): d is PlanDay & { kind: 'apply'; count: number } => d.kind === 'apply',
  );
  for (const [i, d] of free.entries()) {
    d.count =
      Math.floor(WEEK_PLAN[pace] / free.length) + (i < WEEK_PLAN[pace] % free.length ? 1 : 0);
  }
  return plan.map((d) =>
    d.kind === 'apply' && d.count === 0 ? { date: d.date, kind: 'rest' } : d,
  );
}
