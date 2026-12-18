import { describe, it, expect, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import type { Resume, Vacancy } from '@/shared/model/types';
import type { Session } from '@/features/adaptation/model/store';
import type { Debrief } from '@/features/events/model/debrief';
import { readStored } from '@/shared/lib/storage';
import {
  addFact,
  collectFacts,
  factsFor,
  isFact,
  removeFact,
  skillsIn,
  useOwnFacts,
} from './facts';
import type { Fact } from './facts';
import { partial } from '@/test/partial';

const resume = partial<Resume>({
  id: 'r',
  title: '',
  fileName: '',
  updatedAt: '2026-11-01T00:00:00Z',
  main: true,
  name: '',
  role: '',
  city: '',
  email: '',
  skills: [],
  education: '',
  doubts: [],
  experience: [
    {
      company: 'Ритейл',
      role: 'Стажёр',
      from: '2025',
      bullets: ['Писал запросы SQL к базе', 'Кратко'],
    },
    {
      company: 'Проект',
      role: 'Аналитик',
      from: '2024',
      bullets: ['Считал A/B тест для лендинга'],
    },
  ],
});
const vacancy = partial<Vacancy>({ id: 'v1', company: 'Альфа' });
const session = (answers: Session['answers'], p: Partial<Session> = {}): Session => ({
  vacancyId: 'v1',
  resumeId: 'r',
  lang: 'ru',
  answers,
  edits: [],
  ...p,
});
const debrief: Debrief = {
  appId: 'app',
  company: 'Бета',
  at: '2026-12-01T00:00:00Z',
  how: 'good',
  asked: 'Как считали метрики продукта\nSQL?',
  stuck: '',
  next: '',
};

describe('skillsIn', () => {
  it('matches whole words case-insensitively', () => {
    expect(skillsIn('Пишу на python и sql каждый день', ['Python', 'SQL', 'Excel'])).toStrictEqual([
      'Python',
      'SQL',
    ]);
    expect(skillsIn('PostgreSQL', ['SQL'])).toStrictEqual([]);
    expect(skillsIn('Знаю C++ и A/B тесты', ['C++', 'A/B', ' ', 'B'])).toStrictEqual([
      'C++',
      'A/B',
      'B',
    ]);
    expect(skillsIn('Power BI-отчёты', ['Power BI'])).toStrictEqual(['Power BI']);
  });
});

describe('isFact', () => {
  it('needs at least three words', () => {
    expect(isFact('Писал запросы SQL')).toBe(true);
    expect(isFact('Писал запросы')).toBe(false);
    expect(isFact('a b c 1 2 3')).toBe(false);
  });
});

describe('collectFacts', () => {
  it('gathers own, resume, answers and interview facts', () => {
    const own: Fact = {
      id: 'own-1',
      text: 'Сделал дашборд в Power BI',
      source: 'own',
      origin: '',
      at: '',
      skills: ['Power BI'],
    };
    const sessions = {
      v1: session(
        {
          'A/B тесты': { kind: 'yes', text: 'Проводил тест на курсе аналитики' },
          Tableau: { kind: 'no' },
          DAX: { kind: 'yes', text: '  ' },
        },
        { generatedAt: '2026-12-02T00:00:00Z' },
      ),
      v2: session(
        { Python: { kind: 'yes', text: 'Писал скрипты на Python' } },
        { vacancyId: 'v2', exportedAt: '2026-12-03T00:00:00Z' },
      ),
    };
    const out = collectFacts(resume, {
      sessions,
      vacancies: [vacancy],
      debriefs: [debrief],
      own: [own],
      known: ['SQL', 'A/B', 'Python'],
    });
    expect(out.map((f) => f.id)).toStrictEqual([
      'own-1',
      'r-0-0',
      'r-1-0',
      'a-v1-A/B тесты',
      'a-v2-Python',
      'd-app-0',
    ]);
    expect(out[1]).toMatchObject({
      source: 'resume',
      origin: 'Стажёр, Ритейл',
      at: resume.updatedAt,
      skills: ['SQL'],
    });
    expect(out[2].skills).toStrictEqual(['A/B']);
    expect(out[3]).toMatchObject({
      source: 'answer',
      origin: 'Альфа · A/B тесты',
      at: '2026-12-02T00:00:00Z',
      skills: ['A/B'],
    });
    expect(out[4]).toMatchObject({
      origin: 'Python',
      at: '2026-12-03T00:00:00Z',
      skills: ['Python'],
    });
    expect(out[5]).toMatchObject({
      source: 'interview',
      origin: 'Бета',
      text: 'Как считали метрики продукта',
    });
  });

  it('works without a resume', () => {
    expect(
      collectFacts(undefined, { sessions: {}, vacancies: [], debriefs: [], own: [], known: [] }),
    ).toStrictEqual([]);
  });
});

describe('factsFor', () => {
  it('finds proof for a skill, skipping interview questions', () => {
    const facts: Fact[] = [
      { id: '1', text: 'x', source: 'own', origin: '', at: '', skills: ['sql'] },
      { id: '2', text: 'Писал SQL запросы', source: 'resume', origin: '', at: '', skills: [] },
      {
        id: '3',
        text: 'Про SQL спросили',
        source: 'interview',
        origin: '',
        at: '',
        skills: ['SQL'],
      },
      { id: '4', text: 'Делал отчёты', source: 'answer', origin: '', at: '', skills: [] },
    ];
    expect(factsFor(facts, 'SQL').map((f) => f.id)).toStrictEqual(['1', '2']);
  });
});

describe('own facts', () => {
  it('adds, persists and removes', () => {
    vi.spyOn(Date, 'now').mockReturnValue(1_700_000_000_000);
    const { result } = renderHook(() => useOwnFacts());
    let f!: Fact;
    act(() => {
      f = addFact('  Настроил отчёты в Excel  ', ['Excel', 'SQL'], true);
    });
    expect(f).toMatchObject({
      id: `own-${(1_700_000_000_000).toString(36)}`,
      text: 'Настроил отчёты в Excel',
      source: 'own',
      skills: ['Excel'],
      voice: true,
    });
    expect(result.current).toStrictEqual([f]);
    expect(readStored('memory', { own: [] })).toStrictEqual({ own: [f] });
    act(() => removeFact(f.id));
    expect(result.current).toStrictEqual([]);
  });
});
