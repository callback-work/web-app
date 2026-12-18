import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { Application } from '@/shared/model/types';
import { notifyPrefs } from '@/features/notifications/model/prefs';
import {
  confidenceLevel,
  firstSent,
  groupApplications,
  lastEvent,
  needsReminder,
  nextKind,
  silenceDays,
  wasSent,
} from './useTracker';

const NOW = new Date('2026-12-18T10:00:00.000Z');
const daysAgo = (n: number) => new Date(NOW.getTime() - n * 86_400_000).toISOString();

const app = (p: Partial<Application> & Pick<Application, 'id'>): Application => ({
  company: 'Acme',
  title: 'Analyst',
  city: '',
  source: 'hh',
  status: 'sent',
  archived: false,
  history: [{ status: 'sent', at: daysAgo(1), source: 'manual' }],
  next: { kind: 'wait' },
  ...p,
});

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(NOW);
});

afterEach(() => {
  vi.useRealTimers();
  notifyPrefs.set((s) => ({ ...s, silenceDays: 7 }));
});

describe('history helpers', () => {
  it('lastEvent and firstSent', () => {
    const a = app({
      id: 'a',
      history: [
        { status: 'saved', at: '1', source: 'manual' },
        { status: 'sent', at: '2', source: 'manual' },
        { status: 'viewed', at: '3', source: 'mail' },
      ],
    });
    expect(lastEvent(a)?.status).toBe('viewed');
    expect(firstSent(a)).toBe('2');
    expect(wasSent(a)).toBe(true);
    const saved = app({
      id: 's',
      status: 'saved',
      history: [{ status: 'saved', at: '1', source: 'manual' }],
    });
    expect(firstSent(saved)).toBeUndefined();
    expect(wasSent(saved)).toBe(false);
    expect(lastEvent(app({ id: 'e', history: [] }))).toBeUndefined();
  });

  it('silenceDays counts whole days since the last event', () => {
    expect(
      silenceDays(
        app({ id: 'a', history: [{ status: 'sent', at: daysAgo(3.5), source: 'manual' }] }),
      ),
    ).toBe(3);
    expect(silenceDays(app({ id: 'b', history: [] }))).toBe(0);
    expect(
      silenceDays(
        app({ id: 'c', history: [{ status: 'sent', at: daysAgo(10), source: 'manual' }] }),
        new Date(daysAgo(5)),
      ),
    ).toBe(5);
  });
});

describe('needsReminder', () => {
  const old = (p: Partial<Application> = {}) =>
    app({ id: 'a', history: [{ status: 'sent', at: daysAgo(8), source: 'manual' }], ...p });

  it('fires after the silence period for sent and viewed', () => {
    expect(needsReminder(old())).toBe(true);
    expect(needsReminder(old({ status: 'viewed' }))).toBe(true);
    expect(needsReminder(old({ next: { kind: 'remind' } }))).toBe(true);
    expect(needsReminder(old({ next: undefined }))).toBe(true);
  });

  it('respects the configured number of days', () => {
    expect(needsReminder(old(), 10)).toBe(false);
    notifyPrefs.set((s) => ({ ...s, silenceDays: 14 }));
    expect(needsReminder(old())).toBe(false);
    expect(
      needsReminder(
        app({ id: 'x', history: [{ status: 'sent', at: daysAgo(7), source: 'manual' }] }),
        7,
      ),
    ).toBe(true);
  });

  it('is off for archived, quiet, review, other statuses and other next kinds', () => {
    expect(needsReminder(old({ archived: true }))).toBe(false);
    expect(needsReminder(old({ quiet: true }))).toBe(false);
    expect(needsReminder(old({ needsReview: true }))).toBe(false);
    expect(needsReminder(old({ status: 'invited' }))).toBe(false);
    expect(needsReminder(old({ next: { kind: 'test' } }))).toBe(false);
  });

  it('counts from the last reminder when it is newer', () => {
    expect(needsReminder(old({ remindedAt: daysAgo(2) }))).toBe(false);
    expect(needsReminder(old({ remindedAt: daysAgo(9) }))).toBe(true);
  });

  it('is false without any history', () => {
    expect(needsReminder(app({ id: 'a', history: [] }))).toBe(false);
  });
});

describe('nextKind', () => {
  it('prefers review, then reminder, then stored next', () => {
    expect(nextKind(app({ id: 'a', needsReview: true, next: { kind: 'offer' } }))).toBe(
      'confirm_reject',
    );
    expect(
      nextKind(app({ id: 'b', history: [{ status: 'sent', at: daysAgo(9), source: 'manual' }] })),
    ).toBe('remind');
    expect(nextKind(app({ id: 'c', next: { kind: 'remind' } }))).toBe('wait');
    expect(nextKind(app({ id: 'd', status: 'test_task', next: { kind: 'test' } }))).toBe('test');
    expect(nextKind(app({ id: 'e', next: undefined }))).toBeUndefined();
  });

  it('uses the passed silence days', () => {
    const a = app({ id: 'a', history: [{ status: 'sent', at: daysAgo(4), source: 'manual' }] });
    expect(nextKind(a)).toBe('wait');
    expect(nextKind(a, 3)).toBe('remind');
  });
});

describe('groupApplications', () => {
  it('splits active applications into groups sorted by recent activity', () => {
    const apps = [
      app({
        id: 'choose',
        status: 'invited',
        next: { kind: 'choose_time' },
        history: [{ status: 'invited', at: daysAgo(3), source: 'mail' }],
      }),
      app({
        id: 'offer',
        status: 'offer',
        next: { kind: 'offer' },
        history: [{ status: 'offer', at: daysAgo(1), source: 'mail' }],
      }),
      app({
        id: 'review',
        status: 'interview',
        needsReview: true,
        history: [{ status: 'interview', at: daysAgo(2), source: 'mail' }],
      }),
      app({
        id: 'iv1',
        status: 'interview',
        next: { kind: 'prepare' },
        history: [{ status: 'interview', at: daysAgo(5), source: 'mail' }],
      }),
      app({
        id: 'iv2',
        status: 'interview',
        next: { kind: 'prepare' },
        history: [{ status: 'interview', at: daysAgo(1), source: 'mail' }],
      }),
      app({ id: 'wait1', history: [{ status: 'sent', at: daysAgo(2), source: 'manual' }] }),
      app({ id: 'wait2', history: [{ status: 'sent', at: daysAgo(1), source: 'manual' }] }),
      app({ id: 'remind', history: [{ status: 'sent', at: daysAgo(9), source: 'manual' }] }),
      app({
        id: 'saved',
        status: 'saved',
        next: undefined,
        history: [{ status: 'saved', at: daysAgo(1), source: 'manual' }],
      }),
      app({ id: 'gone', archived: true }),
    ];
    const g = groupApplications(apps);
    expect(g.attention.map((a) => a.id)).toStrictEqual(['offer', 'review', 'choose']);
    expect(g.interviews.map((a) => a.id)).toStrictEqual(['iv2', 'iv1']);
    expect(g.waiting.map((a) => a.id)).toStrictEqual(['wait2', 'wait1', 'remind']);
    expect(g.saved.map((a) => a.id)).toStrictEqual(['saved']);
  });

  it('returns empty groups for no applications', () => {
    expect(groupApplications([])).toStrictEqual({
      attention: [],
      interviews: [],
      waiting: [],
      saved: [],
    });
  });

  it('keeps archived saved vacancies out', () => {
    expect(
      groupApplications([app({ id: 's', status: 'saved', archived: true })]).saved,
    ).toStrictEqual([]);
  });
});

describe('confidenceLevel', () => {
  it('maps checked, high and medium confidence', () => {
    expect(
      confidenceLevel({ status: 'viewed', at: '', source: 'mail', checked: true, confidence: 0.1 }),
    ).toBe('checked');
    expect(confidenceLevel({ status: 'viewed', at: '', source: 'mail', confidence: 0.85 })).toBe(
      'high',
    );
    expect(confidenceLevel({ status: 'viewed', at: '', source: 'mail' })).toBe('high');
    expect(confidenceLevel({ status: 'viewed', at: '', source: 'mail', confidence: 0.84 })).toBe(
      'medium',
    );
  });
});
