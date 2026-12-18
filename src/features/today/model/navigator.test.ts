import { describe, it, expect } from 'vitest';
import type { Application, Vacancy } from '@/shared/model/types';
import { advise } from './navigator';

const FRI = new Date(2026, 11, 18, 12);
const MON = new Date(2026, 11, 14, 12);
const at = (d: number, h = 12) => new Date(2026, 11, d, h).toISOString();

const app = (p: Partial<Application> & Pick<Application, 'id'>): Application => ({
  company: p.id,
  title: 't',
  city: '',
  source: 'hh',
  status: 'sent',
  archived: false,
  history: [{ status: 'sent', at: at(17), source: 'manual' }],
  ...p,
});
const vac = (id: string, score: number, postedAt = at(16)): Vacancy => ({
  id,
  company: id,
  title: 't',
  city: '',
  format: 'remote',
  source: 'hh',
  score,
  matched: [],
  gaps: [],
  requirements: [],
  duties: [],
  savedAt: '',
  postedAt,
});
const sentOn = (id: string, d: number, vacancyId?: string) =>
  app({ id, vacancyId, history: [{ status: 'sent', at: at(d), source: 'manual' }] });

describe('advise', () => {
  it('returns nothing for a fresh account early in the week', () => {
    expect(advise([], [], 'normal', MON)).toStrictEqual([]);
  });

  it('warns about overload alone when three interviews are near', () => {
    const iv = (id: string, d: number) =>
      app({ id, status: 'interview', interview: { at: at(d) } });
    const apps = [
      iv('a', 19),
      iv('b', 20),
      iv('c', 22),
      iv('past', 17),
      iv('far', 30),
      app({ id: 'gone', archived: true, interview: { at: at(19) } }),
    ];
    expect(advise(apps, [], 'normal', FRI)).toStrictEqual([{ kind: 'overload', interviews: 3 }]);
  });

  it('notices a stall after a quiet week', () => {
    expect(advise([sentOn('a', 5)], [], 'calm', FRI)).toContainEqual({ kind: 'stall', days: 13 });
    expect(advise([sentOn('a', 12)], [], 'calm', FRI).some((a) => a.kind === 'stall')).toBe(false);
  });

  it('suggests more applications midweek when behind plan', () => {
    expect(advise([sentOn('a', 17)], [], 'normal', FRI)).toContainEqual({
      kind: 'few',
      sent: 1,
      plan: 6,
    });
    expect(
      advise([sentOn('a', 17), sentOn('b', 16), sentOn('c', 15)], [], 'normal', FRI).some(
        (a) => a.kind === 'few',
      ),
    ).toBe(false);
    expect(
      advise([sentOn('a', 17)], [], 'normal', new Date(2026, 11, 15, 12)).some(
        (a) => a.kind === 'few',
      ),
    ).toBe(false);
  });

  it('flags late applications by the median delay after posting', () => {
    const vs = [vac('v1', 80, at(1)), vac('v2', 80, at(2)), vac('v3', 80, at(15))];
    const apps = [sentOn('a', 17, 'v1'), sentOn('b', 16, 'v2'), sentOn('c', 17, 'v3')];
    expect(advise(apps, vs, 'calm', FRI)).toContainEqual({ kind: 'late', days: 14 });
    expect(advise(apps.slice(0, 2), vs, 'calm', FRI).some((a) => a.kind === 'late')).toBe(false);
  });

  it('flags a low fit share among recent applications', () => {
    const vs = [vac('v1', 50), vac('v2', 55), vac('v3', 90)];
    const apps = [sentOn('a', 17, 'v1'), sentOn('b', 17, 'v2'), sentOn('c', 17, 'v3')];
    expect(advise(apps, vs, 'calm', FRI)).toContainEqual({ kind: 'lowFit', low: 2, of: 3 });
    expect(
      advise(apps, [vac('v1', 50), vac('v2', 80), vac('v3', 90)], 'calm', FRI).some(
        (a) => a.kind === 'lowFit',
      ),
    ).toBe(false);
  });
});
