import { describe, it, expect } from 'vitest';
import type { AppStatus, Application, Vacancy } from '@/shared/model/types';
import type { Debrief } from '@/features/events/model/debrief';
import { called, diagnose, interviewed, mature, seen } from './diagnosis';
import { partial } from '@/test/partial';

const DAY = 86_400_000;
const NOW = new Date('2026-12-18T12:00:00.000Z').getTime();
const ago = (d: number) => new Date(NOW - d * DAY).toISOString();

const app = (id: string, path: AppStatus[], p: Partial<Application> = {}): Application => ({
  id,
  company: id,
  title: 't',
  city: '',
  source: 'hh',
  status: path.at(-1)!,
  archived: false,
  history: path.map((status, i) => ({ status, at: ago(10 - i), source: 'manual' as const })),
  ...p,
});
const vac = (id: string, gaps: string[]): Vacancy => ({
  id,
  company: id,
  title: 't',
  city: '',
  format: 'remote',
  source: 'hh',
  score: 70,
  matched: [],
  gaps: gaps.map((text) => ({ text })),
  requirements: [],
  duties: [],
  savedAt: '',
  postedAt: '',
});
const none = () => false;
const many = (n: number, path: AppStatus[], prefix: string) =>
  Array.from({ length: n }, (_, i) => app(`${prefix}${i}`, path));

describe('reach helpers', () => {
  it('detect seen, called and interviewed applications', () => {
    expect(seen(app('a', ['sent']))).toBe(false);
    expect(seen(app('a', ['sent', 'rejected']))).toBe(true);
    expect(called(app('a', ['sent', 'viewed']))).toBe(false);
    expect(called(app('a', ['sent', 'test_task']))).toBe(true);
    expect(interviewed(app('a', ['sent', 'interview', 'rejected']))).toBe(true);
  });

  it('mature keeps applications sent at least a week ago', () => {
    const fresh = app('f', ['sent'], {
      history: [{ status: 'sent', at: ago(6), source: 'manual' }],
    });
    const saved = app('s', ['saved']);
    expect(mature([app('a', ['sent']), fresh, saved], NOW).map((a) => a.id)).toStrictEqual(['a']);
  });
});

describe('diagnose', () => {
  it('finds nothing with little data', () => {
    expect(diagnose(many(5, ['sent'], 'a'), [], [], { backed: none, now: NOW })).toStrictEqual([]);
  });

  it('finds unseen resumes', () => {
    const apps = [...many(6, ['sent'], 'a'), app('seen', ['sent', 'viewed'])];
    expect(diagnose(apps, [], [], { backed: none, now: NOW })).toStrictEqual([
      { kind: 'unseen', n: 1, of: 7 },
    ]);
  });

  it('finds views without invitations', () => {
    const apps = [...many(5, ['sent', 'viewed'], 'v'), app('x', ['sent'])];
    expect(diagnose(apps, [], [], { backed: none, now: NOW })).toStrictEqual([
      { kind: 'noInvite', n: 0, of: 5 },
    ]);
    expect(
      diagnose([...many(4, ['sent', 'viewed'], 'v'), app('i', ['sent', 'invited'])], [], [], {
        backed: none,
        now: NOW,
      }),
    ).toStrictEqual([]);
  });

  it('finds rejections after interviews unless there is an offer', () => {
    const lost = many(2, ['sent', 'interview', 'rejected'], 'l');
    expect(
      diagnose([...lost, app('i', ['sent', 'interview'])], [], [], { backed: none, now: NOW }),
    ).toStrictEqual([{ kind: 'afterInterview', n: 2, of: 3 }]);
    expect(
      diagnose([...lost, app('o', ['sent', 'offer'])], [], [], { backed: none, now: NOW }),
    ).toStrictEqual([]);
  });

  it('finds a repeated gap across vacancies and debriefs unless backed', () => {
    const vs = [vac('v1', ['SQL', 'Python']), vac('v2', ['SQL'])];
    const apps = [
      app('a', ['sent'], { vacancyId: 'v1' }),
      app('b', ['sent'], { vacancyId: 'v2' }),
      app('s', ['saved'], { vacancyId: 'v1' }),
    ];
    const debriefs = [
      partial<Debrief>({
        appId: 'a',
        company: 'a',
        at: '',
        how: 'bad',
        asked: '',
        stuck: 'SQL\nКейсы',
        next: '',
      }),
    ];
    expect(diagnose(apps, vs, debriefs, { backed: none, now: NOW })).toStrictEqual([
      { kind: 'gap', n: 3, of: 2, skill: 'SQL' },
    ]);
    expect(diagnose(apps, vs, debriefs, { backed: (s) => s === 'SQL', now: NOW })).toStrictEqual(
      [],
    );
    expect(diagnose(apps, vs, [], { backed: none, now: NOW })).toStrictEqual([]);
  });
});
