import { describe, it, expect } from 'vitest';
import type { Vacancy } from '@/shared/model/types';
import type { Profile } from '@/features/profile/model/store';
import { excluded, profileFit, rank } from './rank';

const vac = (p: Partial<Vacancy> = {}): Vacancy => ({
  id: 'v',
  company: 'Альфа Лаб',
  title: 'Junior Data Analyst',
  city: 'Москва',
  format: 'office',
  source: 'hh',
  score: 70,
  matched: [],
  gaps: [],
  requirements: [],
  duties: [],
  savedAt: '2026-12-01',
  postedAt: '2026-12-01',
  ...p,
});
const P: Profile = {
  roles: ['Аналитик данных'],
  level: 'junior',
  cities: 'Москва, Казань',
  salary: 100_000,
  format: 'any',
  pace: 'normal',
  stop: '',
  employers: [],
  hideEmployers: true,
};

describe('profileFit', () => {
  it('rewards the role through Russian-English twins and the city', () => {
    expect(profileFit(vac(), P)).toStrictEqual({ delta: 8, reasons: ['role', 'city'] });
  });

  it('matches the role by stem in the title', () => {
    expect(profileFit(vac({ title: 'Аналитику данных в банк' }), P).reasons).toContain('role');
    expect(profileFit(vac({ title: 'Менеджер' }), P).reasons).not.toContain('role');
  });

  it('treats remote as fitting any city and penalises another city', () => {
    expect(profileFit(vac({ title: 'x', format: 'remote', city: 'Сочи' }), P)).toStrictEqual({
      delta: 3,
      reasons: ['remote'],
    });
    expect(profileFit(vac({ title: 'x', city: 'Сочи' }), P)).toStrictEqual({
      delta: -12,
      reasons: ['otherCity'],
    });
    expect(profileFit(vac({ title: 'x', city: '' }), P)).toStrictEqual({ delta: 0, reasons: [] });
    expect(
      profileFit(vac({ title: 'x', city: 'Сочи' }), { ...P, cities: '' }).reasons,
    ).toStrictEqual(['city']);
  });

  it('penalises a format mismatch, but hybrid accepts office and quick scores skip it', () => {
    expect(profileFit(vac({ title: 'x' }), { ...P, format: 'remote' }).reasons).toContain('format');
    expect(profileFit(vac({ title: 'x' }), { ...P, format: 'hybrid' }).reasons).not.toContain(
      'format',
    );
    expect(
      profileFit(vac({ title: 'x', quick: true }), { ...P, format: 'remote' }).reasons,
    ).not.toContain('format');
  });

  it('penalises another level', () => {
    expect(profileFit(vac({ title: 'Senior Data Analyst' }), P)).toMatchObject({
      delta: 0,
      reasons: ['role', 'city', 'level'],
    });
    expect(
      profileFit(vac({ title: 'Senior Data Analyst' }), { ...P, level: 'any' }).reasons,
    ).not.toContain('level');
  });

  it('excludes stop words and own employers', () => {
    expect(profileFit(vac(), { ...P, stop: 'альфа; казино' })).toMatchObject({
      delta: -32,
      reasons: ['role', 'city', 'stop'],
    });
    expect(profileFit(vac(), { ...P, employers: ['альфа лаб'] }).reasons).toContain('employer');
    expect(
      profileFit(vac(), { ...P, employers: ['альфа лаб'], hideEmployers: false }).reasons,
    ).not.toContain('employer');
  });

  it('looks at salary', () => {
    expect(
      profileFit(vac({ title: 'x', city: '', salaryFrom: 60_000, salaryTo: 80_000 }), P),
    ).toStrictEqual({ delta: -10, reasons: ['salaryLow'] });
    expect(profileFit(vac({ title: 'x', city: '', salaryFrom: 120_000 }), P)).toStrictEqual({
      delta: 2,
      reasons: ['salary'],
    });
    expect(profileFit(vac({ title: 'x', city: '', salaryTo: 90_000 }), P)).toStrictEqual({
      delta: 0,
      reasons: [],
    });
  });
});

describe('rank and excluded', () => {
  it('adds the profile delta to the score', () => {
    expect(rank(vac())).toBe(70);
    expect(rank(vac(), P)).toBe(78);
  });

  it('excludes only stop words and employers', () => {
    expect(excluded(vac())).toBe(false);
    expect(excluded(vac({ city: 'Сочи' }), P)).toBe(false);
    expect(excluded(vac(), { ...P, stop: 'лаб' })).toBe(true);
  });
});
