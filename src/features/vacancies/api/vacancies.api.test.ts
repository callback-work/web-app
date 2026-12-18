import { describe, it, expect, vi, beforeEach } from 'vitest';
import { db } from '@/shared/api/db';
import type { Resume, Vacancy } from '@/shared/model/types';
import { ask } from '@/features/models/model/llm';
import { sameUrl, scoredKey, textOf, vacanciesApi } from './vacancies.api';
import { partial } from '@/test/partial';

vi.mock(import('@/features/models/model/llm'), () => ({ ask: vi.fn<typeof ask<any>>() }));
const askMock = vi.mocked(ask);
const reply = (data: unknown) =>
  askMock.mockResolvedValueOnce({ data, model: 'm', ref: 'local:m', local: true });

const resume = (p: Partial<Resume> = {}): Resume => ({
  id: 'r1',
  title: 'CV',
  fileName: 'cv',
  updatedAt: '2026-01-01',
  main: true,
  name: 'Иван',
  role: 'Аналитик данных',
  city: 'Москва',
  email: '',
  experience: [
    { company: 'Альфа', role: 'Стажёр', from: '2025-06-01', bullets: ['Писал SQL-запросы'] },
  ],
  skills: ['SQL'],
  education: '',
  doubts: [],
  ...p,
});
const TEXT = `Junior аналитик данных
Компания: Финтех Плюс
Требования:
- SQL
- Python
- Опыт A/B тестов`;
const codeOf = async (p: Promise<unknown>) => {
  try {
    await p;
  } catch (error) {
    return (error as Error).message;
  }
  return 'ok';
};

beforeEach(() => {
  db.resumes.length = 0;
  db.vacancies.length = 0;
  db.applications.length = 0;
  askMock.mockReset();
});

describe('scoredKey', () => {
  it('is stable for the same resume and changes with its text', () => {
    const r = resume();
    expect(scoredKey(r)).toBe(scoredKey(structuredClone(r)));
    expect(scoredKey(r)).toMatch(/^r1@[0-9a-z]+$/);
    expect(scoredKey({ ...r, skills: ['SQL', 'Python'] })).not.toBe(scoredKey(r));
    expect(scoredKey({ ...r, title: 'Другое название', updatedAt: '2027-01-01' })).toBe(
      scoredKey(r),
    );
    expect(scoredKey({ ...r, id: 'r2' })).not.toBe(scoredKey(r));
  });
});

describe('textOf and sameUrl', () => {
  it('builds text from known requirements when there is no vacancy text', () => {
    const v = partial<Vacancy>({
      requirements: ['SQL'],
      matched: ['SQL', 'Excel'],
      gaps: [{ text: 'Python' }],
    });
    expect(textOf(v)).toBe('Требования:\nSQL\nExcel\nPython');
    expect(textOf({ ...v, text: 'полный текст' })).toBe('полный текст');
    expect(textOf({ requirements: [], matched: [], gaps: [] } as unknown as Vacancy)).toBe('');
  });

  it('compares urls without scheme, www and trailing slash', () => {
    expect(sameUrl('https://www.HH.ru/vacancy/1/')).toBe(sameUrl('http://hh.ru/vacancy/1'));
  });
});

describe('vacanciesApi.add', () => {
  it('adds a pasted vacancy with a quick score and tracks it', async () => {
    db.resumes.push(resume());
    const v = await vacanciesApi.add(`  ${TEXT}  `);
    expect(v).toMatchObject({
      title: 'Junior аналитик данных',
      company: 'Финтех Плюс',
      source: 'manual',
      quick: true,
      saved: true,
      text: TEXT,
      scoredWith: scoredKey(resume()),
      matched: ['SQL'],
      requirements: ['SQL', 'Python', 'Опыт A/B тестов'],
      score: 33,
    });
    expect(v.gaps).toStrictEqual([
      { text: 'Python', critical: true },
      { text: 'Опыт A/B тестов', critical: true },
    ]);
    expect(db.vacancies[0].id).toBe(v.id);
    expect(db.applications[0]).toMatchObject({
      company: 'Финтех Плюс',
      status: 'saved',
      vacancyId: v.id,
    });
  });

  it('adds without a resume and without scoredWith', async () => {
    const v = await vacanciesApi.add(TEXT);
    expect(v.scoredWith).toBeUndefined();
    expect(v.matched).toStrictEqual([]);
  });

  it('refuses links, non-vacancies and duplicates', async () => {
    await expect(codeOf(vacanciesApi.add('https://hh.ru/vacancy/123'))).resolves.toBe('noText');
    await expect(codeOf(vacanciesApi.add('привет, как дела'))).resolves.toBe('notVacancy');
    const v = await vacanciesApi.add(TEXT);
    const dup = await vacanciesApi.add(TEXT).catch((error: unknown) => error);
    expect(dup).toMatchObject({ message: 'duplicate', id: v.id });
    db.vacancies[0].url = 'https://hh.ru/vacancy/123';
    await expect(
      vacanciesApi.add('hh.ru/vacancy/123').catch((error: unknown) => error),
    ).resolves.toMatchObject({
      message: 'duplicate',
      id: v.id,
    });
    expect(db.vacancies).toHaveLength(1);
  });
});

describe('vacanciesApi.capture', () => {
  const input = {
    source: 'hh' as const,
    url: 'https://hh.ru/vacancy/9',
    title: ' Аналитик ',
    company: 'Бета',
    city: 'Москва',
    format: 'remote' as const,
    salaryFrom: 90_000.6,
    salaryTo: -1,
    postedAt: '2026-12-01T10:00:00Z',
    text: TEXT,
  };

  it('saves a captured vacancy and finds it again by url', async () => {
    db.resumes.push(resume());
    const first = await vacanciesApi.capture(input);
    expect(first.existed).toBe(false);
    expect(first.v).toMatchObject({
      title: 'Аналитик',
      company: 'Бета',
      format: 'remote',
      salaryFrom: 90_001,
      salaryTo: undefined,
      postedAt: '2026-12-01T10:00:00.000Z',
      scoredWith: scoredKey(resume()),
    });
    const again = await vacanciesApi.capture({ ...input, url: 'https://www.hh.ru/vacancy/9/' });
    expect(again).toMatchObject({ existed: true, v: { id: first.v.id } });
  });

  it('checks selections and telegram posts look like vacancies', async () => {
    await expect(codeOf(vacanciesApi.capture({ ...input, url: 'ftp://x' }))).resolves.toBe(
      'noText',
    );
    await expect(
      codeOf(vacanciesApi.capture({ ...input, source: 'telegram', text: 'Котики' })),
    ).resolves.toBe('notVacancy');
    await expect(
      codeOf(vacanciesApi.capture({ ...input, bySelection: true, text: 'короткий текст' })),
    ).resolves.toBe('notVacancy');
    const v = await vacanciesApi.capture({
      ...input,
      bySelection: true,
      source: 'bad' as never,
      format: 'space' as never,
    });
    expect(v.v).toMatchObject({ source: 'site', format: 'office' });
  });
});

describe('rescore on read', () => {
  it('rescores quick vacancies when the main resume changes', async () => {
    db.resumes.push(resume({ skills: [], experience: [] }));
    const v = await vacanciesApi.add(TEXT);
    expect(v.score).toBe(0);
    const better = resume({ skills: ['SQL', 'Python'] });
    db.resumes[0] = better;
    const [after] = await vacanciesApi.list();
    expect(after).toMatchObject({
      scoredWith: scoredKey(better),
      quick: true,
      matched: ['SQL', 'Python'],
      score: 67,
    });
  });

  it('rescores a model-checked vacancy from its requirements and leaves fresh ones alone', async () => {
    const r = resume();
    db.resumes.push(r);
    db.vacancies.push(
      {
        id: 'v1',
        company: 'A',
        title: 'B',
        city: '',
        format: 'office',
        source: 'hh',
        score: 90,
        matched: ['Python'],
        gaps: [],
        requirements: ['Python'],
        duties: [],
        savedAt: '',
        postedAt: '',
        scoredWith: 'old@key',
      },
      {
        id: 'v2',
        company: 'A',
        title: 'C',
        city: '',
        format: 'office',
        source: 'hh',
        score: 90,
        matched: [],
        gaps: [],
        requirements: [],
        duties: [],
        savedAt: '',
        postedAt: '',
        scoredWith: scoredKey(r),
      },
    );
    const list = await vacanciesApi.list();
    expect(list[0]).toMatchObject({ quick: true, scoredWith: scoredKey(r), score: 0 });
    expect(list[1]).toMatchObject({ score: 90 });
    const v1 = await vacanciesApi.get('v1');
    expect(v1.score).toBe(0);
  });

  it('hides hidden vacancies from the list', async () => {
    const v = await vacanciesApi.add(TEXT);
    await vacanciesApi.setHidden(v.id, true);
    await expect(vacanciesApi.list()).resolves.toStrictEqual([]);
    await vacanciesApi.setSaved(v.id, false);
    await vacanciesApi.link(v.id, 'app-1');
    expect(db.vacancies[0]).toMatchObject({ hidden: true, saved: false, applicationId: 'app-1' });
    await expect(codeOf(vacanciesApi.get('nope'))).resolves.toBe('not found');
  });
});

describe('vacanciesApi.analyze', () => {
  it('merges the model answer, keeps what the model left empty and updates the application', async () => {
    db.resumes.push(resume());
    const v = await vacanciesApi.add(TEXT);
    reply({
      title: 'Аналитик данных',
      company: '',
      city: 'Москва',
      format: 'unknown',
      salaryFrom: 100_000,
      salaryTo: null,
      duties: ['Отчёты'],
      requirements: [
        { text: 'SQL', must: true, have: 'yes', evidence: 'Писал SQL-запросы' },
        { text: 'Python', must: false, have: 'partly', evidence: '' },
      ],
    });
    const after = await vacanciesApi.analyze(v.id);
    expect(after).toMatchObject({
      title: 'Аналитик данных',
      company: 'Финтех Плюс',
      city: 'Москва',
      format: 'office',
      salaryFrom: 100_000,
      duties: ['Отчёты'],
      quick: false,
      scoredWith: scoredKey(resume()),
      matched: ['SQL'],
      gaps: [{ text: 'Python', partly: true }],
      score: 83,
      evidence: { SQL: 'Писал SQL-запросы' },
    });
    expect(askMock.mock.calls[0][0].prompt).toContain(TEXT);
    expect(db.applications[0]).toMatchObject({
      title: 'Аналитик данных',
      city: 'Москва',
      company: 'Финтех Плюс',
    });
  });

  it('only rescores a vacancy without its own text', async () => {
    db.vacancies.push({
      id: 'v1',
      company: 'A',
      title: 'B',
      city: '',
      format: 'office',
      source: 'hh',
      score: 10,
      matched: [],
      gaps: [{ text: 'SQL' }],
      requirements: [],
      duties: [],
      savedAt: '',
      postedAt: '',
    });
    reply({ title: 'Новое', requirements: [{ text: 'SQL', must: true, have: 'no' }] });
    const after = await vacanciesApi.analyze('v1');
    expect(after).toMatchObject({ title: 'B', quick: false, scoredWith: undefined, score: 0 });
    expect(askMock.mock.calls[0][0].prompt).toContain('Требования:\nSQL');
  });

  it('fails without text and passes model errors through', async () => {
    db.vacancies.push({
      id: 'v1',
      company: 'A',
      title: 'B',
      city: '',
      format: 'office',
      source: 'hh',
      score: 10,
      matched: [],
      gaps: [],
      requirements: [],
      duties: [],
      savedAt: '',
      postedAt: '',
    });
    await expect(codeOf(vacanciesApi.analyze('v1'))).resolves.toBe('noText');
    const v = await vacanciesApi.add(TEXT);
    askMock.mockRejectedValueOnce(new Error('model down'));
    await expect(codeOf(vacanciesApi.analyze(v.id))).resolves.toBe('model down');
    expect(db.vacancies[0].quick).toBe(true);
  });
});
