import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import type { AppStatus, Application, Vacancy } from '@/shared/model/types';
import type { Session } from '@/features/adaptation/model/store';
import type { Debrief } from '@/features/events/model/debrief';
import {
  adherence,
  dayOf,
  endExperiment,
  endsAt,
  EXP_DAYS,
  extendExperiment,
  isOver,
  outcome,
  rate,
  startExperiment,
  useExperiment,
  usePastExperiments,
} from './experiment';
import type { Experiment } from './experiment';
import { partial } from '@/test/partial';

const DAY = 86_400_000;
const START = new Date('2026-12-10T12:00:00.000Z');
const at = (d: number) => new Date(START.getTime() + d * DAY).toISOString();

const app = (
  id: string,
  sent: number,
  path: AppStatus[] = [],
  p: Partial<Application> = {},
): Application => ({
  id,
  company: id,
  title: 't',
  city: '',
  source: 'hh',
  status: path.at(-1) ?? 'sent',
  archived: false,
  history: [
    { status: 'sent', at: at(sent), source: 'manual' },
    ...path.map((status) => ({ status, at: at(sent + 0.5), source: 'mail' as const })),
  ],
  ...p,
});
const exp = (p: Partial<Experiment> = {}): Experiment => ({
  kind: 'adaptAll',
  diag: 'unseen',
  startedAt: START.toISOString(),
  days: EXP_DAYS,
  ...p,
});

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(START);
  endExperiment('notYet');
});

afterEach(() => {
  vi.useRealTimers();
});

describe('experiment store', () => {
  it('starts, extends and ends an experiment', () => {
    const { result } = renderHook(() => ({ cur: useExperiment(), past: usePastExperiments() }));
    act(() => startExperiment('gap', 'SQL'));
    expect(result.current.cur).toStrictEqual({
      kind: 'closeGap',
      diag: 'gap',
      skill: 'SQL',
      startedAt: START.toISOString(),
      days: 7,
    });
    act(() => extendExperiment());
    expect(result.current.cur?.days).toBe(14);
    vi.setSystemTime(new Date(at(3)));
    act(() => endExperiment('done'));
    expect(result.current.cur).toBeUndefined();
    expect(result.current.past[0]).toMatchObject({
      kind: 'closeGap',
      verdict: 'done',
      endedAt: at(3),
    });
  });

  it('maps each diagnosis to its experiment', () => {
    const { result } = renderHook(() => useExperiment());
    for (const [diag, kind] of [
      ['unseen', 'adaptAll'],
      ['noInvite', 'topFit'],
      ['afterInterview', 'prepEach'],
    ] as const) {
      act(() => startExperiment(diag));
      expect(result.current?.kind).toBe(kind);
    }
  });

  it('ignores extend and end without a current experiment', () => {
    act(() => endExperiment('notYet'));
    const before = renderHook(() => usePastExperiments()).result.current;
    act(() => {
      extendExperiment();
      endExperiment('better');
    });
    expect(renderHook(() => useExperiment()).result.current).toBeUndefined();
    expect(renderHook(() => usePastExperiments()).result.current).toBe(before);
  });

  it('keeps the last ten past experiments', () => {
    for (let i = 0; i < 12; i += 1) {
      act(() => {
        startExperiment('unseen');
        endExperiment('same');
      });
    }
    expect(renderHook(() => usePastExperiments()).result.current).toHaveLength(10);
  });
});

describe('timing', () => {
  it('computes the end, whether it is over and the current day', () => {
    const e = exp();
    expect(endsAt(e)).toBe(START.getTime() + 7 * DAY);
    expect(isOver(e, START.getTime() + 7 * DAY - 1)).toBe(false);
    expect(isOver(e, START.getTime() + 7 * DAY)).toBe(true);
    expect(dayOf(e, START.getTime())).toBe(1);
    expect(dayOf(e, START.getTime() + 2.5 * DAY)).toBe(3);
    expect(dayOf(e, START.getTime() + 30 * DAY)).toBe(7);
  });
});

describe('rate', () => {
  const apps = [
    app('a', 0, ['viewed']),
    app('b', 0, ['viewed', 'invited']),
    app('c', 0),
    app('d', 0, ['interview', 'rejected']),
    app('e', 0, ['interview']),
  ];

  it('measures the share for each diagnosis', () => {
    expect(rate('unseen', apps)).toStrictEqual({ n: 4, of: 5 });
    expect(rate('noInvite', apps)).toStrictEqual({ n: 3, of: 4 });
    expect(rate('afterInterview', apps)).toStrictEqual({ n: 1, of: 2 });
    expect(rate('gap', apps)).toStrictEqual({ n: 0, of: 0 });
  });
});

describe('adherence', () => {
  const sessions = { v1: partial<Session>({ exportedAt: 'x' }), v2: partial<Session>({}) };
  const vacancies = [
    { id: 'v1', score: 75 },
    { id: 'v2', score: 60 },
  ] as Vacancy[];

  it('counts adapted and top-fit applications sent during the experiment', () => {
    const apps = [
      app('a', 1, [], { vacancyId: 'v1' }),
      app('b', 2, [], { vacancyId: 'v2' }),
      app('c', 3),
      app('before', -1, [], { vacancyId: 'v1' }),
      app('after', 8, [], { vacancyId: 'v1' }),
    ];
    expect(adherence(exp(), apps, { sessions, vacancies, debriefs: [] })).toStrictEqual({
      n: 1,
      of: 3,
    });
    expect(
      adherence(exp({ kind: 'topFit' }), apps, { sessions, vacancies, debriefs: [] }),
    ).toStrictEqual({ n: 1, of: 3 });
    expect(
      adherence(exp({ kind: 'closeGap' }), apps, { sessions, vacancies, debriefs: [] }),
    ).toStrictEqual({ n: 0, of: 0 });
  });

  it('counts past interviews with a debrief', () => {
    vi.setSystemTime(new Date(at(5)));
    const apps = [
      app('a', -5, [], { interview: { at: at(1) } }),
      app('b', -5, [], { interview: { at: at(2) } }),
      app('c', -5, [], { interview: { at: at(6) } }),
      app('d', -9, [], { interview: { at: at(-1) } }),
    ];
    const debriefs = [partial<Debrief>({ appId: 'a' })];
    expect(
      adherence(exp({ kind: 'prepEach' }), apps, { sessions, vacancies, debriefs }),
    ).toStrictEqual({
      n: 1,
      of: 2,
    });
  });
});

describe('outcome', () => {
  const end = START.getTime() + 7 * DAY;
  const before = [
    app('b1', -3, ['viewed']),
    app('b2', -5),
    app('b3', -10),
    app('b4', -20),
    app('old', -40, ['viewed']),
  ];

  it('is not ready before the end', () => {
    expect(outcome(exp(), before, false, end - 1).verdict).toBe('notYet');
  });

  it('needs at least four applications during the experiment', () => {
    const o = outcome(exp(), [...before, app('d1', 1, ['viewed'])], false, end);
    expect(o).toStrictEqual({ before: { n: 1, of: 4 }, during: { n: 1, of: 1 }, verdict: 'few' });
  });

  const during = (seen: number) =>
    Array.from({ length: 4 }, (_, i) => app(`d${i}`, 1 + i, i < seen ? ['viewed'] : []));

  it('compares shares before and during', () => {
    expect(outcome(exp(), [...before, ...during(3)], false, end).verdict).toBe('better');
    expect(outcome(exp(), [...before, ...during(1)], false, end).verdict).toBe('same');
    expect(
      outcome(
        exp(),
        [
          ...before.map((a) => ({
            ...a,
            history: [
              ...a.history,
              { status: 'viewed' as const, at: a.history[0].at, source: 'mail' as const },
            ],
          })),
          ...during(1),
        ],
        false,
        end,
      ).verdict,
    ).toBe('worse');
    expect(outcome(exp(), during(1), false, end)).toMatchObject({
      before: { n: 0, of: 0 },
      verdict: 'better',
    });
    expect(outcome(exp(), during(0), false, end).verdict).toBe('same');
  });

  it('closes a gap when the fact is added', () => {
    const e = exp({ kind: 'closeGap', diag: 'gap', skill: 'SQL' });
    expect(outcome(e, [], true, START.getTime()).verdict).toBe('done');
    expect(outcome(e, [], false, START.getTime()).verdict).toBe('notYet');
    expect(outcome(e, [], false, end).verdict).toBe('same');
  });
});
