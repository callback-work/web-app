import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { db } from '@/shared/api/db';
import { ApiError } from '@/shared/api/client';
import type { Application, Vacancy } from '@/shared/model/types';
import { trackerApi } from './tracker.api';

const NOW = new Date('2026-12-18T10:00:00.000Z');

const app = (p: Partial<Application> & Pick<Application, 'id'>): Application => ({
  company: 'Acme',
  title: 'Analyst',
  city: '',
  source: 'hh',
  status: 'sent',
  archived: false,
  history: [{ status: 'sent', at: '2026-12-10T10:00:00.000Z', source: 'manual' }],
  ...p,
});

const vacancy = (p: Partial<Vacancy> & Pick<Vacancy, 'id'>): Vacancy => ({
  company: 'Acme',
  title: 'Analyst',
  city: 'Москва',
  format: 'remote',
  source: 'hh',
  score: 80,
  matched: [],
  gaps: [],
  requirements: [],
  duties: [],
  savedAt: NOW.toISOString(),
  postedAt: NOW.toISOString(),
  ...p,
});

const get = (id: string) => db.applications.find((a) => a.id === id)!;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(NOW);
  db.applications = [];
  db.vacancies = [];
});

afterEach(() => {
  vi.useRealTimers();
});

describe('trackerApi.list / get', () => {
  it('returns clones of stored applications', async () => {
    db.applications = [app({ id: 'a' })];
    const list = await trackerApi.list();
    expect(list).toStrictEqual(db.applications);
    expect(list[0]).not.toBe(db.applications[0]);
  });

  it('get throws invalid ApiError for an unknown id', async () => {
    await expect(trackerApi.get('nope')).rejects.toBeInstanceOf(ApiError);
    await expect(trackerApi.get('nope')).rejects.toMatchObject({ code: 'invalid' });
  });
});

describe('trackerApi.changeStatus', () => {
  it('moves forward, records history and keeps next', async () => {
    db.applications = [app({ id: 'a', next: { kind: 'wait' } })];
    const r = await trackerApi.changeStatus({ id: 'a', status: 'viewed', source: 'manual' });
    expect(r.status).toBe('viewed');
    expect(r.history.at(-1)).toStrictEqual({
      status: 'viewed',
      at: NOW.toISOString(),
      source: 'manual',
    });
    expect(get('a').next).toStrictEqual({ kind: 'wait' });
  });

  it('rejects backwards transitions', async () => {
    db.applications = [app({ id: 'a', status: 'interview' })];
    await expect(
      trackerApi.changeStatus({ id: 'a', status: 'viewed', source: 'manual' }),
    ).rejects.toMatchObject({ code: 'invalid' });
    expect(get('a').status).toBe('interview');
  });

  it('archives on rejection and clears next', async () => {
    db.applications = [app({ id: 'a', next: { kind: 'wait' } })];
    await trackerApi.changeStatus({ id: 'a', status: 'rejected', source: 'manual' });
    expect(get('a')).toMatchObject({ status: 'rejected', archived: true, next: undefined });
  });

  it('sets next to offer on offer', async () => {
    db.applications = [app({ id: 'a', status: 'interview' })];
    await trackerApi.changeStatus({ id: 'a', status: 'offer', source: 'manual' });
    expect(get('a').next).toStrictEqual({ kind: 'offer' });
    expect(get('a').archived).toBe(false);
  });

  it('turns confirm_reject into wait and clears review', async () => {
    db.applications = [
      app({ id: 'a', status: 'viewed', needsReview: true, next: { kind: 'confirm_reject' } }),
    ];
    await trackerApi.changeStatus({ id: 'a', status: 'invited', source: 'manual' });
    expect(get('a')).toMatchObject({
      status: 'invited',
      needsReview: false,
      next: { kind: 'wait' },
    });
  });

  it('allows rejection from a final status only while in review', async () => {
    db.applications = [app({ id: 'a', status: 'offer', needsReview: true })];
    await trackerApi.changeStatus({ id: 'a', status: 'rejected', source: 'manual' });
    expect(get('a').status).toBe('rejected');
    db.applications = [app({ id: 'b', status: 'offer' })];
    await expect(
      trackerApi.changeStatus({ id: 'b', status: 'rejected', source: 'manual' }),
    ).rejects.toBeInstanceOf(ApiError);
  });
});

describe('trackerApi.resolveReview', () => {
  it('confirms a rejection', async () => {
    db.applications = [
      app({ id: 'a', status: 'viewed', needsReview: true, next: { kind: 'confirm_reject' } }),
    ];
    await trackerApi.resolveReview('a', true);
    expect(get('a')).toMatchObject({
      status: 'rejected',
      archived: true,
      needsReview: false,
      next: undefined,
    });
    expect(get('a').history.at(-1)).toMatchObject({ status: 'rejected', source: 'manual' });
  });

  it('keeps waiting when not a rejection', async () => {
    db.applications = [
      app({ id: 'a', status: 'viewed', needsReview: true, next: { kind: 'confirm_reject' } }),
    ];
    await trackerApi.resolveReview('a', false);
    expect(get('a')).toMatchObject({
      status: 'viewed',
      archived: false,
      needsReview: false,
      next: { kind: 'wait' },
    });
  });
});

describe('trackerApi.fromMail', () => {
  const mail = { company: 'Acme', from: 'hr@acme.ru', quote: 'Приглашаем', title: 'Analyst' };

  it('creates a new application for an unknown company', async () => {
    const r = await trackerApi.fromMail({
      ...mail,
      company: 'Новая',
      from: 'no-reply@hh.ru',
      status: 'invited',
      letterId: 'l1',
      confidence: 0.9,
    });
    expect(r).toMatchObject({
      company: 'Новая',
      status: 'invited',
      source: 'hh',
      next: { kind: 'wait' },
    });
    expect(r.history).toStrictEqual([
      {
        status: 'invited',
        at: NOW.toISOString(),
        source: 'mail',
        quote: 'Приглашаем',
        checked: true,
        letterId: 'l1',
        confidence: 0.9,
      },
    ]);
    expect(db.applications[0].id).toBe(r.id);
  });

  it('uses site source for non-hh senders', async () => {
    const r = await trackerApi.fromMail({ ...mail, company: 'Другая', status: 'viewed' });
    expect(r.source).toBe('site');
  });

  it('matches company case-insensitively and prefers active applications', async () => {
    db.applications = [
      app({ id: 'old', company: 'ACME ', archived: true, status: 'rejected' }),
      app({ id: 'cur', company: 'acme' }),
    ];
    const r = await trackerApi.fromMail({ ...mail, status: 'test_task' });
    expect(r.id).toBe('cur');
    expect(get('cur')).toMatchObject({ status: 'test_task', next: { kind: 'test' } });
  });

  it('ignores impossible transitions and only clears review when checked', async () => {
    db.applications = [app({ id: 'a', status: 'interview', needsReview: true })];
    await trackerApi.fromMail({ ...mail, status: 'viewed' });
    expect(get('a')).toMatchObject({ status: 'interview', needsReview: false });
    expect(get('a').history).toHaveLength(1);
  });

  it('asks to confirm an unchecked rejection', async () => {
    db.applications = [app({ id: 'a', status: 'viewed' })];
    await trackerApi.fromMail({ ...mail, status: 'rejected', checked: false });
    expect(get('a')).toMatchObject({
      status: 'viewed',
      needsReview: true,
      next: { kind: 'confirm_reject' },
      archived: false,
    });
    expect(get('a').history.at(-1)).toMatchObject({
      status: 'viewed',
      source: 'mail',
      checked: false,
    });
  });

  it('creates a sent application in review for an unchecked rejection from a new company', async () => {
    const r = await trackerApi.fromMail({
      ...mail,
      company: 'Zeta',
      status: 'rejected',
      checked: false,
    });
    expect(r).toMatchObject({
      status: 'sent',
      needsReview: true,
      next: { kind: 'confirm_reject' },
    });
  });

  it('archives a checked rejection', async () => {
    db.applications = [app({ id: 'a', next: { kind: 'wait' } })];
    await trackerApi.fromMail({ ...mail, status: 'rejected' });
    expect(get('a')).toMatchObject({ status: 'rejected', archived: true, next: undefined });
  });

  it('does not duplicate history for the same status', async () => {
    db.applications = [
      app({
        id: 'a',
        status: 'viewed',
        history: [{ status: 'viewed', at: 'x', source: 'mail' }],
        next: { kind: 'remind' },
      }),
    ];
    await trackerApi.fromMail({ ...mail, status: 'viewed' });
    expect(get('a').history).toHaveLength(1);
    expect(get('a').next).toStrictEqual({ kind: 'wait' });
  });

  it('keeps next for statuses without a default next', async () => {
    db.applications = [app({ id: 'a', next: { kind: 'remind' } })];
    await trackerApi.fromMail({ ...mail, status: 'closed' });
    expect(get('a')).toMatchObject({ status: 'closed', next: { kind: 'remind' } });
  });
});

describe('trackerApi.fromBoard', () => {
  const item = {
    source: 'hh' as const,
    url: 'https://hh.ru/vacancy/1',
    title: 'Analyst',
    company: 'Acme',
    status: 'viewed' as const,
  };

  it('updates an application linked through a vacancy url', async () => {
    db.vacancies = [vacancy({ id: 'v1', url: 'http://www.hh.ru/vacancy/1/' })];
    db.applications = [app({ id: 'a', vacancyId: 'v1' })];
    const r = await trackerApi.fromBoard({ items: [item], add: false });
    expect(r).toStrictEqual({ changed: 1, added: 0 });
    expect(get('a').history.at(-1)).toMatchObject({ status: 'viewed', source: 'extension' });
  });

  it('matches by company and title when no vacancy', async () => {
    db.applications = [app({ id: 'a', company: ' ACME', title: 'analyst ' })];
    const r = await trackerApi.fromBoard({ items: [{ ...item, status: 'rejected' }], add: false });
    expect(r.changed).toBe(1);
    expect(get('a')).toMatchObject({ status: 'rejected', archived: true, next: undefined });
  });

  it('skips unknown items unless add or a vacancy exists', async () => {
    await expect(trackerApi.fromBoard({ items: [item], add: false })).resolves.toStrictEqual({
      changed: 0,
      added: 0,
    });
    expect(db.applications).toHaveLength(0);
    db.vacancies = [
      vacancy({ id: 'v1', url: 'hh.ru/vacancy/1', company: 'Из вакансии', city: 'Казань' }),
    ];
    await expect(trackerApi.fromBoard({ items: [item], add: false })).resolves.toStrictEqual({
      changed: 0,
      added: 1,
    });
    expect(db.applications[0]).toMatchObject({
      company: 'Из вакансии',
      city: 'Казань',
      vacancyId: 'v1',
      next: { kind: 'wait' },
    });
  });

  it('adds new items when asked, archived if rejected', async () => {
    const r = await trackerApi.fromBoard({
      items: [
        item,
        { ...item, url: 'u2', title: 'Other', status: 'rejected' },
        { ...item, url: 'u3', title: 'Sent', status: 'sent' },
      ],
      add: true,
    });
    expect(r).toStrictEqual({ changed: 0, added: 3 });
    const byTitle = (t: string) => db.applications.find((a) => a.title === t)!;
    expect(byTitle('Other')).toMatchObject({ archived: true, next: undefined });
    expect(byTitle('Sent').next).toStrictEqual({ kind: 'wait' });
  });

  it('skips same or backwards statuses', async () => {
    db.applications = [
      app({ id: 'a', status: 'interview' }),
      app({ id: 'b', title: 'B', status: 'viewed' }),
    ];
    const r = await trackerApi.fromBoard({ items: [item, { ...item, title: 'B' }], add: false });
    expect(r).toStrictEqual({ changed: 0, added: 0 });
  });
});

describe('trackerApi.undoMail / correctMail', () => {
  const mailed = () =>
    app({
      id: 'a',
      status: 'rejected',
      archived: true,
      interview: { at: 'x', link: 'l' },
      history: [
        { status: 'sent', at: '1', source: 'manual' },
        { status: 'rejected', at: '2', source: 'mail' },
      ],
    });

  it('undoes the last mail status', async () => {
    db.applications = [mailed()];
    const r = await trackerApi.undoMail('a');
    expect(r).toMatchObject({
      status: 'sent',
      archived: false,
      needsReview: false,
      next: { kind: 'wait' },
    });
    expect(r.history).toHaveLength(1);
  });

  it('drops fields the undone status brought', async () => {
    db.applications = [
      app({
        id: 'a',
        status: 'interview',
        interview: { at: 'x', link: 'l' },
        history: [
          { status: 'invited', at: '1', source: 'manual' },
          { status: 'interview', at: '2', source: 'mail' },
        ],
      }),
    ];
    await trackerApi.undoMail('a');
    expect(get('a').interview).toStrictEqual({ at: undefined, link: 'l' });
    db.applications = [
      app({
        id: 'b',
        status: 'test_task',
        testTask: { due: 'd', brief: 'b' },
        history: [
          { status: 'sent', at: '1', source: 'manual' },
          { status: 'test_task', at: '2', source: 'mail' },
        ],
      }),
    ];
    await trackerApi.undoMail('b');
    expect(get('b').testTask).toBeUndefined();
    db.applications = [
      app({
        id: 'c',
        status: 'offer',
        offer: { salary: 1 },
        history: [
          { status: 'sent', at: '1', source: 'manual' },
          { status: 'offer', at: '2', source: 'mail' },
        ],
      }),
    ];
    await trackerApi.undoMail('c');
    expect(get('c').offer).toBeUndefined();
  });

  it('refuses to undo a manual status or a single event', async () => {
    db.applications = [
      app({ id: 'a' }),
      app({ id: 'b', history: [{ status: 'viewed', at: '1', source: 'mail' }] }),
    ];
    await expect(trackerApi.undoMail('a')).rejects.toMatchObject({ code: 'invalid' });
    await expect(trackerApi.undoMail('b')).rejects.toMatchObject({ code: 'invalid' });
  });

  it('corrects the last mail status and marks it checked', async () => {
    db.applications = [mailed()];
    const r = await trackerApi.correctMail({ id: 'a', status: 'invited' });
    expect(r).toMatchObject({ status: 'invited', archived: false, next: { kind: 'wait' } });
    expect(r.history.at(-1)).toMatchObject({ status: 'invited', checked: true, source: 'mail' });
    const t = await trackerApi.correctMail({ id: 'a', status: 'test_task' });
    expect(t.next).toStrictEqual({ kind: 'test' });
    const rej = await trackerApi.correctMail({ id: 'a', status: 'rejected' });
    expect(rej).toMatchObject({ archived: true, next: undefined });
  });

  it('refuses to correct a manual status', async () => {
    db.applications = [app({ id: 'a' })];
    await expect(trackerApi.correctMail({ id: 'a', status: 'viewed' })).rejects.toBeInstanceOf(
      ApiError,
    );
  });
});

describe('trackerApi.add', () => {
  it('adds a trimmed application at the top', async () => {
    db.applications = [app({ id: 'x' })];
    const r = await trackerApi.add({
      company: '  Новая  ',
      title: ' Аналитик ',
      source: 'site',
      status: 'viewed',
      sentAt: '2026-12-01T00:00:00.000Z',
    });
    expect(db.applications[0].id).toBe(r.id);
    expect(r).toMatchObject({
      company: 'Новая',
      title: 'Аналитик',
      archived: false,
      next: { kind: 'wait' },
      history: [{ status: 'viewed', at: '2026-12-01T00:00:00.000Z', source: 'manual' }],
    });
  });

  it('promotes a saved application for the same vacancy instead of duplicating', async () => {
    db.applications = [
      app({
        id: 's',
        status: 'saved',
        vacancyId: 'v1',
        history: [{ status: 'saved', at: '1', source: 'manual' }],
      }),
    ];
    const r = await trackerApi.add({
      company: 'Acme',
      title: 'Analyst',
      source: 'hh',
      status: 'sent',
      sentAt: '2',
      vacancyId: 'v1',
    });
    expect(r.id).toBe('s');
    expect(db.applications).toHaveLength(1);
    expect(get('s')).toMatchObject({ status: 'sent', next: { kind: 'wait' } });
    expect(get('s').history).toHaveLength(2);
  });
});

describe('trackerApi archive helpers', () => {
  it('closeSearch archives open applications keeping existing notes', async () => {
    db.applications = [
      app({ id: 'a' }),
      app({ id: 'b', archiveNote: 'своя' }),
      app({ id: 'c', archived: true }),
    ];
    const ids = await trackerApi.closeSearch('Поиск завершён');
    expect(ids).toStrictEqual(['a', 'b']);
    expect(get('a')).toMatchObject({ archived: true, archiveNote: 'Поиск завершён' });
    expect(get('b').archiveNote).toBe('своя');
  });

  it('reopen restores only listed ids', async () => {
    db.applications = [app({ id: 'a', archived: true }), app({ id: 'b', archived: true })];
    await trackerApi.reopen(['a']);
    expect(get('a').archived).toBe(false);
    expect(get('b').archived).toBe(true);
  });

  it('archive toggles the flag', async () => {
    db.applications = [app({ id: 'a' })];
    const archived = await trackerApi.archive('a', true);
    expect(archived.archived).toBe(true);
    const restored = await trackerApi.archive('a', false);
    expect(restored.archived).toBe(false);
    await expect(trackerApi.archive('zz', true)).rejects.toBeInstanceOf(ApiError);
  });

  it('remove and restore round-trip', async () => {
    db.applications = [app({ id: 'a' }), app({ id: 'b' })];
    const removed = await trackerApi.remove('a');
    expect(db.applications.map((a) => a.id)).toStrictEqual(['b']);
    await trackerApi.restore(removed);
    expect(db.applications.map((a) => a.id)).toStrictEqual(['a', 'b']);
  });

  it('remove refuses an unknown id and keeps the rest', async () => {
    db.applications = [app({ id: 'a' }), app({ id: 'b' })];
    await expect(trackerApi.remove('zz')).rejects.toMatchObject({ code: 'invalid' });
    expect(db.applications.map((a) => a.id)).toStrictEqual(['a', 'b']);
  });

  it('update merges a patch', async () => {
    db.applications = [app({ id: 'a' })];
    const r = await trackerApi.update('a', { notes: 'привет', quiet: true });
    expect(r).toMatchObject({ notes: 'привет', quiet: true, company: 'Acme' });
  });
});
