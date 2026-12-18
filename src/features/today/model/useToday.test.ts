import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { Application, Vacancy } from '@/shared/model/types';
import { profileStore } from '@/features/profile/model/store';
import {
  acceptPlan,
  buildTasks,
  hideTask,
  planAccepted,
  setPace,
  setPause,
  todayHidden,
  todayStore,
  unhideTask,
  weekPlan,
  weekStats,
  WEEK_PLAN,
} from './useToday';

const NOW = new Date(2026, 11, 18, 12, 0);
const local = (d: number, h = 12) => new Date(2026, 11, d, h).toISOString();

const app = (p: Partial<Application> & Pick<Application, 'id'>): Application => ({
  company: p.id,
  title: 'Analyst',
  city: '',
  source: 'hh',
  status: 'sent',
  archived: false,
  history: [{ status: 'sent', at: local(17), source: 'manual' }],
  next: { kind: 'wait' },
  ...p,
});
const vacancy = (id: string): Vacancy => ({
  id,
  company: 'V',
  title: id,
  city: '',
  format: 'remote',
  source: 'hh',
  score: 80,
  matched: [],
  gaps: [],
  requirements: [],
  duties: [],
  savedAt: '',
  postedAt: '',
});

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(NOW);
  todayStore.set({ hidden: {} });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('buildTasks', () => {
  const apps = [
    app({ id: 'wait' }),
    app({ id: 'remind', history: [{ status: 'sent', at: local(5), source: 'manual' }] }),
    app({ id: 'prep', status: 'interview', next: { kind: 'prepare' } }),
    app({ id: 'test', status: 'test_task', next: { kind: 'test' } }),
    app({ id: 'choose', status: 'invited', next: { kind: 'choose_time' } }),
    app({ id: 'offer', status: 'offer', next: { kind: 'offer' } }),
    app({ id: 'review', status: 'viewed', needsReview: true }),
  ];

  it('orders application tasks by urgency and keeps three', () => {
    expect(buildTasks(apps, [], false).map((t) => `${t.kind}:${t.id}`)).toStrictEqual([
      'choose_time:choose',
      'offer:offer',
      'test:test',
    ]);
  });

  it('skips hidden tasks and waiting applications', () => {
    const ids = buildTasks(apps, ['choose', 'offer', 'test'], false).map((t) => t.id);
    expect(ids).toStrictEqual(['review', 'prep', 'remind']);
  });

  it('keeps only interviews and deadlines while paused, without advice or picks', () => {
    const tasks = buildTasks(apps, [], true, {
      picks: [{ vacancy: vacancy('v1'), score: 90 }],
      advice: [{ kind: 'stall', days: 9 }],
    });
    expect(tasks.map((t) => t.kind)).toStrictEqual(['choose_time', 'test', 'prepare']);
  });

  it('adds the first visible advice and vacancy picks after application tasks', () => {
    const tasks = buildTasks(
      [app({ id: 'test', status: 'test_task', next: { kind: 'test' } })],
      ['n:stall'],
      false,
      {
        picks: [
          { vacancy: vacancy('v1'), score: 90, ready: true },
          { vacancy: vacancy('v2'), score: 70 },
        ],
        advice: [
          { kind: 'stall', days: 9 },
          { kind: 'late', days: 6 },
        ],
      },
    );
    expect(tasks.map((t) => t.id)).toStrictEqual(['test', 'n:late', 'v:v1']);
    expect(tasks[2]).toMatchObject({ kind: 'apply', score: 90, ready: true });
  });

  it('drops picks when the advice is to slow down', () => {
    const tasks = buildTasks([], [], false, {
      picks: [{ vacancy: vacancy('v1'), score: 90 }],
      advice: [{ kind: 'overload', interviews: 3 }],
    });
    expect(tasks.map((t) => t.id)).toStrictEqual(['n:overload']);
  });

  it('marks picks not ready by default and honours silence days', () => {
    expect(
      buildTasks([], [], false, { picks: [{ vacancy: vacancy('v1'), score: 50 }] })[0],
    ).toMatchObject({
      id: 'v:v1',
      ready: false,
    });
    expect(
      buildTasks([app({ id: 'w' })], [], false, { picks: [], silenceDays: 0 }).map((t) => t.kind),
    ).toStrictEqual(['remind']);
  });
});

describe('hidden tasks and pause', () => {
  it('hides and unhides tasks for today only', () => {
    hideTask('a');
    hideTask('b');
    expect(todayHidden(todayStore.get())).toStrictEqual(['a', 'b']);
    unhideTask('a');
    expect(todayHidden(todayStore.get())).toStrictEqual(['b']);
    vi.setSystemTime(new Date(2026, 11, 19, 12));
    expect(todayHidden(todayStore.get())).toStrictEqual([]);
  });

  it('sets and clears the pause', () => {
    setPause('2027-01-01T00:00:00.000Z');
    expect(todayStore.get().pausedUntil).toBe('2027-01-01T00:00:00.000Z');
    setPause(undefined);
    expect(todayStore.get().pausedUntil).toBeUndefined();
  });

  it('accepts the plan for a week and resets it when pace changes', () => {
    const monday = new Date(2026, 11, 21);
    acceptPlan(monday);
    expect(planAccepted(todayStore.get(), monday)).toBe(true);
    expect(planAccepted(todayStore.get(), new Date(2026, 11, 28))).toBe(false);
    setPace('hard');
    expect(profileStore.get().pace).toBe('hard');
    expect(planAccepted(todayStore.get(), monday)).toBe(false);
    setPace('normal');
  });
});

describe('weekStats', () => {
  it('counts this week since Monday', () => {
    const apps = [
      app({
        id: 'a',
        history: [
          { status: 'sent', at: local(14, 9), source: 'manual' },
          { status: 'viewed', at: local(15), source: 'mail' },
          { status: 'invited', at: local(16), source: 'mail' },
        ],
      }),
      app({
        id: 'b',
        history: [
          { status: 'sent', at: local(13), source: 'manual' },
          { status: 'rejected', at: local(17), source: 'mail' },
        ],
      }),
      app({ id: 'c', history: [{ status: 'saved', at: local(15), source: 'manual' }] }),
      app({
        id: 'd',
        history: [
          { status: 'sent', at: local(18, 8), source: 'manual' },
          { status: 'interview', at: local(18, 9), source: 'manual' },
        ],
      }),
    ];
    const s = weekStats(apps);
    expect(s.start).toStrictEqual(new Date(2026, 11, 14));
    expect(s).toMatchObject({ sent: 2, replies: 3, invites: 2, views: 1, rejects: 1 });
  });

  it('treats Sunday as the end of the week', () => {
    expect(weekStats([], new Date(2026, 11, 20, 23)).start).toStrictEqual(new Date(2026, 11, 14));
    expect(weekStats([], new Date(2026, 11, 21, 1)).start).toStrictEqual(new Date(2026, 11, 21));
  });
});

describe('weekPlan', () => {
  const start = new Date(2026, 11, 14);
  type Day = ReturnType<typeof weekPlan>[number];
  const countOrKind = (d: Day) => (d.kind === 'apply' ? d.count : d.kind);
  const applyCount = (d: Day) => (d.kind === 'apply' ? d.count : 0);

  it('spreads the pace over next week and ends with a review', () => {
    const plan = weekPlan([], 'normal', start);
    expect(plan.map((d) => d.date.getDate())).toStrictEqual([21, 22, 23, 24, 25]);
    expect(plan.map(countOrKind)).toStrictEqual([2, 2, 1, 1, 'review']);
    expect(plan.filter((d) => d.kind === 'apply').reduce((n, d) => n + applyCount(d), 0)).toBe(
      WEEK_PLAN.normal,
    );
  });

  it('turns empty days into rest days', () => {
    expect(weekPlan([], 'calm', start).map(countOrKind)).toStrictEqual([1, 1, 1, 'rest', 'review']);
  });

  it('plans interview days and the day before them', () => {
    const apps = [
      app({
        id: 'iv',
        company: 'Пиксель',
        interview: { at: new Date(2026, 11, 23, 15).toISOString() },
      }),
      app({
        id: 'gone',
        archived: true,
        interview: { at: new Date(2026, 11, 21, 15).toISOString() },
      }),
    ];
    const plan = weekPlan(apps, 'normal', start);
    expect(plan.map((d) => d.kind)).toStrictEqual([
      'apply',
      'prep',
      'interview',
      'apply',
      'review',
    ]);
    expect(plan[1]).toMatchObject({ company: 'Пиксель' });
    expect(plan.filter((d) => d.kind === 'apply').map(applyCount)).toStrictEqual([3, 3]);
  });
});
