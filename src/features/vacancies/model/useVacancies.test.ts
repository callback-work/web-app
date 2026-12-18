import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { Vacancy } from '@/shared/model/types';
import type { Profile } from '@/features/profile/model/store';
import { vacanciesApi } from '../api/vacancies.api';
import {
  analyzeOnce,
  filterVacancies,
  freshPicks,
  isAnalyzing,
  isFresh,
  verdict,
} from './useVacancies';

const NOW = Date.now();
const ago = (days: number) => new Date(NOW - days * 86_400_000).toISOString();
const vac = (id: string, p: Partial<Vacancy> = {}): Vacancy => ({
  id,
  company: 'Альфа',
  title: 'Junior Data Analyst',
  city: 'Москва',
  format: 'office',
  source: 'hh',
  score: 70,
  matched: [],
  gaps: [],
  requirements: [],
  duties: [],
  savedAt: ago(0),
  postedAt: ago(1),
  ...p,
});
const P: Profile = {
  roles: ['Аналитик данных'],
  level: 'junior',
  cities: 'Москва',
  salary: 0,
  format: 'any',
  pace: 'normal',
  stop: 'казино',
  employers: [],
  hideEmployers: true,
};

describe('isFresh and verdict', () => {
  it('calls vacancies under three days old fresh unless closed', () => {
    expect(isFresh(vac('a'))).toBe(true);
    expect(isFresh(vac('a', { postedAt: ago(4) }))).toBe(false);
    expect(isFresh(vac('a', { closed: true }))).toBe(false);
  });

  it('turns a score into a verdict', () => {
    expect([verdict(90), verdict(75), verdict(74), verdict(60), verdict(59)]).toStrictEqual([
      'high',
      'high',
      'mid',
      'mid',
      'low',
    ]);
  });
});

describe('filterVacancies', () => {
  const list = [
    vac('low', { score: 40 }),
    vac('top', { score: 90 }),
    vac('closed', { score: 99, closed: true }),
    vac('saved', { score: 50, saved: true }),
    vac('applied', { score: 80, applicationId: 'a1', saved: true }),
    vac('stop', { score: 95, company: 'Казино Рояль' }),
    vac('stopApplied', { score: 95, company: 'Казино', applicationId: 'a2' }),
  ];

  it('sorts open ones by rank and closed last, hiding applied', () => {
    expect(filterVacancies(list, 'fresh', []).map((v) => v.id)).toStrictEqual([
      'stop',
      'top',
      'saved',
      'low',
      'closed',
    ]);
  });

  it('hides stop-listed vacancies for a profile, unless already applied', () => {
    expect(filterVacancies(list, 'fresh', [], P).map((v) => v.id)).toStrictEqual([
      'top',
      'saved',
      'low',
      'closed',
    ]);
    expect(filterVacancies(list, 'saved', [], P).map((v) => v.id)).toStrictEqual([
      'applied',
      'saved',
    ]);
  });

  it('shows vacancies with a session in preparation', () => {
    expect(filterVacancies(list, 'prep', ['low', 'applied']).map((v) => v.id)).toStrictEqual([
      'low',
    ]);
  });
});

describe('freshPicks', () => {
  it('takes fresh, open, well ranked vacancies', () => {
    const list = [
      vac('a', { score: 70 }),
      vac('b', { score: 90 }),
      vac('old', { score: 99, postedAt: ago(5) }),
      vac('weak', { score: 40 }),
      vac('hidden', { score: 99, hidden: true }),
      vac('applied', { score: 99, applicationId: 'x' }),
      vac('stop', { score: 99, title: 'Казино аналитик' }),
      vac('c', { score: 60 }),
    ];
    expect(freshPicks(list, P).map((v) => v.id)).toStrictEqual(['b', 'a', 'c']);
    expect(freshPicks(list, P, 1).map((v) => v.id)).toStrictEqual(['b']);
  });
});

describe('analyzeOnce', () => {
  beforeEach(() => vi.restoreAllMocks());

  it('runs one analysis per vacancy at a time', async () => {
    let done!: (v: Vacancy) => void;
    const spy = vi.spyOn(vacanciesApi, 'analyze').mockImplementation(
      async () =>
        new Promise((resolve) => {
          done = resolve;
        }),
    );
    const a = analyzeOnce('v1');
    const b = analyzeOnce('v1');
    expect(a).toBe(b);
    expect(isAnalyzing('v1')).toBe(true);
    expect(spy).toHaveBeenCalledOnce();
    done(vac('v1'));
    await a;
    expect(isAnalyzing('v1')).toBe(false);
    spy.mockRejectedValueOnce(new Error('down'));
    await expect(analyzeOnce('v1')).rejects.toThrow('down');
    expect(isAnalyzing('v1')).toBe(false);
    expect(spy).toHaveBeenCalledTimes(2);
  });
});
