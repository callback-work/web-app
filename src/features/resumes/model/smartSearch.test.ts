import { describe, it, expect } from 'vitest';
import type { Resume, Vacancy } from '@/shared/model/types';
import type { Profile } from '@/features/profile/model/store';
import { skillDemand, smartTips } from './smartSearch';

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
  savedAt: '2026-12-01',
  postedAt: '2026-12-01',
  ...p,
});
const R: Resume = {
  id: 'r1',
  title: 'CV',
  fileName: 'cv',
  updatedAt: '2026-01-01',
  main: true,
  name: 'Иван',
  role: 'Аналитик',
  city: 'Москва',
  email: '',
  experience: [
    {
      company: 'Бета',
      role: 'Стажёр',
      from: '2025-01-01',
      bullets: ['Делал дашборды в Power BI', 'Писал на Python'],
    },
  ],
  skills: ['SQL'],
  education: '',
  doubts: [],
};
const P: Profile = {
  roles: ['Аналитик данных'],
  level: 'junior',
  cities: 'Москва',
  salary: 90_000,
  format: 'any',
  pace: 'normal',
  stop: '',
  employers: [],
  hideEmployers: true,
};

describe('skillDemand', () => {
  it('counts skills across vacancies and checks the resume', () => {
    const list = [
      vac('1', {
        matched: ['SQL'],
        gaps: [{ text: 'Power BI' }],
        requirements: ['Опыт с Tableau или Power BI'],
      }),
      vac('2', { matched: ['sql'], requirements: ['Знание Tableau', 'Python, Power BI'] }),
      vac('3', {
        gaps: [{ text: 'Python' }, { text: 'Опыт от 3 лет' }],
        requirements: ['Senior level'],
      }),
    ];
    expect(skillDemand(list, R)).toStrictEqual([
      { skill: 'SQL', n: 2, has: 'skills' },
      { skill: 'Power BI', n: 2, has: 'fact', fact: 'Делал дашборды в Power BI' },
      { skill: 'Tableau', n: 2, has: 'none' },
      { skill: 'Python', n: 2, has: 'fact', fact: 'Писал на Python' },
    ]);
  });

  it('respects the minimum count', () => {
    expect(skillDemand([vac('1', { matched: ['Git'] })], R, 1)).toStrictEqual([
      { skill: 'Git', n: 1, has: 'none' },
    ]);
    expect(skillDemand([vac('1', { matched: ['Git'] })], R)).toStrictEqual([]);
  });
});

describe('smartTips', () => {
  it('suggests a title, skills from facts and missing skills', () => {
    const list = [
      vac('1', { title: 'Аналитик данных', gaps: [{ text: 'Power BI' }, { text: 'Tableau' }] }),
      vac('2', { title: 'Аналитик данных', gaps: [{ text: 'Power BI' }, { text: 'Tableau' }] }),
      vac('3', { title: 'Data Analyst', gaps: [{ text: 'Power BI' }] }),
      vac('4', { title: 'Аналитик данных', hidden: true, gaps: [{ text: 'Excel' }] }),
    ];
    expect(smartTips(list, R, P)).toStrictEqual({
      targets: 3,
      title: { now: 'Аналитик', top: 'Аналитик данных', n: 2 },
      add: [{ skill: 'Power BI', n: 3, fact: 'Делал дашборды в Power BI' }],
      missing: [{ skill: 'Tableau', n: 2 }],
      salary: 90_000,
    });
  });

  it('keeps the title when it already matches and skips a zero salary', () => {
    const list = [
      vac('1', { title: 'аналитик' }),
      vac('2', { title: 'Аналитик' }),
      vac('3', { title: 'аналитик', closed: true }),
    ];
    const tips = smartTips(list, R, { ...P, salary: 0 });
    expect(tips.title).toBeUndefined();
    expect(tips.salary).toBeUndefined();
    expect(tips.targets).toBe(2);
  });

  it('works with no vacancies', () => {
    expect(smartTips([], R, P)).toStrictEqual({
      targets: 0,
      title: undefined,
      add: [],
      missing: [],
      salary: 90_000,
    });
  });
});
