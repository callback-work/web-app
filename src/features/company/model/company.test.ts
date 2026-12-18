import { describe, it, expect } from 'vitest';
import type { Application, StatusEvent, Vacancy } from '@/shared/model/types';
import type { Debrief } from '@/features/events/model/debrief';
import type { Target } from '@/features/targets/model/targets';
import { companyAsks, companyMoments, companyPath, companyStats, sameCompany } from './company';

const d = (day: number) => new Date(Date.UTC(2026, 10, day, 12)).toISOString();
const ev = (status: StatusEvent['status'], day: number, quote?: string): StatusEvent => ({
  status,
  at: d(day),
  source: 'mail',
  quote,
});
const app = (
  id: string,
  status: Application['status'],
  history: StatusEvent[],
  p: Partial<Application> = {},
): Application => ({
  id,
  company: 'Альфа',
  title: `Роль ${id}`,
  city: 'Москва',
  source: 'hh',
  status,
  archived: false,
  history,
  ...p,
});
const debrief = (appId: string, asked: string, p: Partial<Debrief> = {}): Debrief => ({
  appId,
  company: 'Альфа',
  at: d(20),
  how: 'good',
  asked,
  stuck: 'Про SQL\nПро Python',
  next: '',
  ...p,
});
const vac = (matched: string[], gaps: string[]): Vacancy => ({
  id: Math.random().toString(),
  company: 'Альфа',
  title: 'X',
  city: '',
  format: 'remote',
  source: 'hh',
  score: 50,
  matched,
  gaps: gaps.map((text) => ({ text })),
  requirements: [],
  duties: [],
  savedAt: d(1),
  postedAt: d(1),
});

describe('sameCompany and companyPath', () => {
  it('compares names loosely', () => {
    expect(sameCompany(' Альфа Лаб ', 'альфа лаб')).toBe(true);
    expect(sameCompany('Альфа', 'Бета')).toBe(false);
  });

  it('encodes the path', () => {
    expect(companyPath(' Финтех Плюс ')).toBe(`/company/${encodeURIComponent('Финтех Плюс')}`);
    expect(companyPath('A&B/C')).toBe('/company/A%26B%2FC');
  });
});

describe('companyStats', () => {
  it('is empty with no applications', () => {
    expect(companyStats([], [])).toStrictEqual({
      applied: 0,
      answered: 0,
      waitDays: undefined,
      furthest: undefined,
      offers: 0,
      rejects: 0,
      active: 0,
      asked: [],
    });
  });

  it('counts answers, average wait and furthest stage', () => {
    const apps = [
      app('a', 'interview', [ev('sent', 1), ev('viewed', 2), ev('invited', 5), ev('interview', 8)]),
      app('b', 'rejected', [ev('sent', 1), ev('rejected', 10)]),
      app('c', 'sent', [ev('sent', 3)]),
      app('d', 'saved', [ev('saved', 3)]),
      app('e', 'offer', [ev('saved', 1), ev('sent', 2), ev('offer', 4)], { archived: true }),
    ];
    const s = companyStats(apps, [
      debrief('a', 'Расскажите о себе\nПочему мы\nSQL\nPython'),
      debrief('zzz', 'Чужой вопрос'),
    ]);
    expect(s).toStrictEqual({
      applied: 4,
      answered: 3,
      waitDays: 5,
      furthest: 'offer',
      offers: 1,
      rejects: 1,
      active: 2,
      asked: ['Расскажите о себе', 'Почему мы', 'SQL'],
    });
  });

  it('ignores archived for active and handles silence', () => {
    const s = companyStats(
      [app('a', 'viewed', [ev('sent', 1), ev('viewed', 2)], { archived: true })],
      [],
    );
    expect(s).toMatchObject({
      applied: 1,
      answered: 0,
      waitDays: undefined,
      furthest: 'viewed',
      active: 0,
    });
  });
});

describe('companyMoments', () => {
  it('merges history, debriefs and target, newest first', () => {
    const apps = [app('a', 'invited', [ev('sent', 1), ev('invited', 5, 'Ждём вас')])];
    const target: Target = {
      id: 't',
      company: 'Альфа',
      tier: 'dream',
      addedAt: d(2),
      people: [
        {
          id: 'p1',
          name: 'Анна',
          role: 'HR',
          channel: 'telegram',
          kind: 'hiring',
          writtenAt: d(3),
          repliedAt: d(4),
        },
        { id: 'p2', name: 'Олег', role: '', channel: 'mail', kind: 'friend' },
      ],
    };
    const m = companyMoments(apps, [debrief('a', 'Q', { at: d(6) })], target);
    expect(m.map((x) => [x.kind, x.title])).toStrictEqual([
      ['debrief', 'Роль a'],
      ['status', 'Роль a'],
      ['reply', 'Анна'],
      ['message', 'Анна'],
      ['target', 'dream'],
      ['status', 'Роль a'],
    ]);
    expect(m[0]).toMatchObject({ quote: 'Про SQL', appId: 'a', source: 'good' });
    expect(m[1]).toMatchObject({ status: 'invited', quote: 'Ждём вас', source: 'mail' });
  });

  it('works without a target and drops undated moments', () => {
    const apps = [
      app('a', 'sent', [{ status: 'sent', at: '', source: 'manual' }, ev('viewed', 2)]),
    ];
    expect(companyMoments(apps, [], undefined).map((x) => x.status)).toStrictEqual(['viewed']);
  });
});

describe('companyAsks', () => {
  it('collects requirements and marks covered ones', () => {
    expect(
      companyAsks([vac(['SQL'], ['Python', 'Tableau']), vac(['Python'], ['SQL', 'DAX'])]),
    ).toStrictEqual([
      { text: 'SQL', has: true },
      { text: 'Python', has: true },
      { text: 'Tableau', has: false },
      { text: 'DAX', has: false },
    ]);
    expect(companyAsks([])).toStrictEqual([]);
  });
});
