import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import type { TFunction } from 'i18next';
import '@/app/i18n';
import { db } from '@/shared/api/db';
import type { Application } from '@/shared/model/types';
import { notifyPrefs } from './prefs';
import type { NotifyPrefs } from './prefs';
import { currentReminders, upcomingReminders } from './reminders';
import { stubNotification } from './fakeNotification';

const NOW = new Date(2026, 11, 18, 12, 0);
const at = (d: number, h: number, m = 0) => new Date(2026, 11, d, h, m);
const iso = (d: number, h: number, m = 0) => at(d, h, m).toISOString();
const t = ((k: string, o?: Record<string, unknown>) =>
  o ? `${k} ${Object.values(o).join('|')}` : k) as unknown as TFunction;
const time = (d: Date) => `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
const P: NotifyPrefs = { ...notifyPrefs.get(), week: false };

const app = (p: Partial<Application> & Pick<Application, 'id'>): Application => ({
  company: 'Acme',
  title: 'Analyst',
  city: '',
  source: 'hh',
  status: 'sent',
  archived: false,
  history: [{ status: 'sent', at: iso(17, 12), source: 'manual' }],
  next: { kind: 'wait' },
  ...p,
});

describe('upcomingReminders', () => {
  it('reminds a day before a test task is due', () => {
    const r = upcomingReminders(
      [app({ id: 'a', status: 'test_task', testTask: { due: iso(20, 18), brief: '' } })],
      P,
      { t, time },
      NOW,
    );
    expect(r).toStrictEqual([
      {
        id: `a:test:${iso(20, 18)}`,
        at: iso(19, 18),
        until: iso(20, 18),
        title: 'notifications:remind.test',
        body: 'Acme · Analyst',
        path: '/tracker/a',
      },
    ]);
  });

  it('moves reminders out of quiet hours', () => {
    const r = upcomingReminders(
      [app({ id: 'a', status: 'offer', offer: { salary: 1, deadline: iso(20, 7) } })],
      P,
      { t, time },
      NOW,
    );
    expect(r[0]).toMatchObject({
      id: `a:offer:${iso(20, 7)}`,
      at: iso(19, 9),
      title: 'notifications:remind.offer',
    });
  });

  it('drops reminders pushed past their deadline', () => {
    expect(
      upcomingReminders(
        [app({ id: 'a', status: 'interview', interview: { at: iso(18, 23) } })],
        { ...P, from: '20:00' },
        { t, time },
        NOW,
      ),
    ).toStrictEqual([]);
  });

  it('reminds two hours before an interview and skips past ones', () => {
    const r = upcomingReminders(
      [
        app({
          id: 'a',
          status: 'interview',
          next: { kind: 'prepare' },
          interview: { at: iso(18, 15) },
        }),
        app({
          id: 'b',
          status: 'invited',
          next: { kind: 'prepare' },
          interview: { at: iso(18, 13) },
        }),
        app({ id: 'c', status: 'offer', interview: { at: iso(18, 16) } }),
      ],
      P,
      { t, time },
      NOW,
    );
    expect(r).toStrictEqual([
      expect.objectContaining({
        id: `a:interview:${iso(18, 15)}`,
        at: iso(18, 13),
        title: 'notifications:remind.interview 15:00',
      }),
    ]);
  });

  it('reminds after the silence period from the last event or reminder', () => {
    const r = upcomingReminders(
      [app({ id: 'a', history: [{ status: 'sent', at: iso(12, 12), source: 'manual' }] })],
      P,
      { t, time },
      NOW,
    );
    expect(r).toStrictEqual([
      expect.objectContaining({
        id: `a:silence:${iso(12, 12)}`,
        at: iso(19, 12),
        until: iso(21, 12),
        body: 'notifications:remind.silenceBody',
      }),
    ]);
    expect(r[0].title).toBe('notifications:remind.silence Acme|common:days 7');
    const later = upcomingReminders(
      [
        app({
          id: 'a',
          history: [{ status: 'sent', at: iso(5, 12), source: 'manual' }],
          remindedAt: iso(14, 12),
        }),
      ],
      P,
      { t, time },
      NOW,
    );
    expect(later[0]).toMatchObject({ id: `a:silence:${iso(14, 12)}`, at: iso(21, 12) });
  });

  it('skips silence for quiet, review, other statuses and actions', () => {
    const base = {
      history: [{ status: 'sent' as const, at: iso(12, 12), source: 'manual' as const }],
    };
    const apps = [
      app({ id: 'q', ...base, quiet: true }),
      app({ id: 'r', ...base, needsReview: true }),
      app({ id: 'i', ...base, status: 'invited' }),
      app({ id: 'n', ...base, next: { kind: 'test' } }),
      app({ id: 'x', ...base, archived: true }),
    ];
    expect(upcomingReminders(apps, P, { t, time }, NOW)).toStrictEqual([]);
    expect(
      upcomingReminders([app({ id: 'a', ...base })], { ...P, silence: false }, { t, time }, NOW),
    ).toStrictEqual([]);
  });

  it('skips deadline reminders when turned off and far ones', () => {
    const apps = [app({ id: 'a', status: 'test_task', testTask: { due: iso(20, 18), brief: '' } })];
    expect(upcomingReminders(apps, { ...P, deadlines: false }, { t, time }, NOW)).toStrictEqual([]);
    const far = [
      app({
        id: 'a',
        status: 'test_task',
        testTask: { due: new Date(2027, 1, 1, 12).toISOString(), brief: '' },
      }),
    ];
    expect(upcomingReminders(far, P, { t, time }, NOW)).toStrictEqual([]);
  });

  it('adds the weekly summary on the next Friday evening', () => {
    const fri = at(18, 18);
    expect(upcomingReminders([], { ...P, week: true }, { t, time }, NOW)).toStrictEqual([
      {
        id: `week:${fri.toISOString().slice(0, 10)}`,
        at: fri.toISOString(),
        until: new Date(fri.getTime() + 12 * 3_600_000).toISOString(),
        title: 'notifications:remind.week',
        body: 'notifications:remind.weekBody',
        path: '/week',
      },
    ]);
    expect(upcomingReminders([], { ...P, week: true }, { t, time }, at(18, 19))[0].at).toBe(
      iso(25, 18),
    );
    expect(upcomingReminders([], { ...P, week: true }, { t, time }, at(15, 10))[0].at).toBe(
      iso(18, 18),
    );
  });

  it('sorts reminders by time', () => {
    const r = upcomingReminders(
      [
        app({ id: 'a', status: 'test_task', testTask: { due: iso(21, 18), brief: '' } }),
        app({ id: 'b', status: 'interview', interview: { at: iso(18, 15) } }),
      ],
      { ...P, week: true },
      { t, time },
      NOW,
    );
    expect(r.map((x) => x.id.split(':')[0])).toStrictEqual(['b', 'week', 'a']);
  });
});

describe('currentReminders', () => {
  beforeEach(() => {
    db.applications = [app({ id: 'a', status: 'interview', interview: { at: iso(18, 15) } })];
    notifyPrefs.set({ ...notifyPrefs.get(), week: false });
  });

  afterEach(() => {
    db.applications = [];
  });

  it('is empty without permission', () => {
    stubNotification('default');
    expect(currentReminders(NOW)).toStrictEqual([]);
  });

  it('is empty in the sample space', () => {
    stubNotification('granted');
    localStorage.setItem('callback:space', 'sample');
    expect(currentReminders(NOW)).toStrictEqual([]);
  });

  it('builds translated reminders from local data', () => {
    stubNotification('granted');
    const r = currentReminders(NOW);
    expect(r).toHaveLength(1);
    expect(r[0].title).toMatch(/^Собеседование в 15:00$/);
    expect(r[0].body).toBe('Acme · Analyst');
  });
});
