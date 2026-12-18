import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { Resume, Vacancy } from '@/shared/model/types';
import { ask } from '@/features/models/model/llm';
import {
  applyEdits,
  coverLinks,
  findMadeUp,
  generatePackage,
  genderOf,
  rephrase,
  settle,
} from './generate';
import type { Raw } from './generate';
import type { Edit, Session } from './store';

vi.mock(import('@/features/models/model/llm'), () => ({ ask: vi.fn<typeof ask<any>>() }));
const askMock = vi.mocked(ask);
const reply = (data: unknown) =>
  askMock.mockResolvedValueOnce({ data, model: 'm', ref: 'local:m', local: true });

const V: Vacancy = {
  id: 'v1',
  company: 'Альфа Лаб',
  title: 'Junior Data Analyst',
  city: 'Москва',
  format: 'hybrid',
  source: 'hh',
  score: 70,
  matched: ['SQL', 'Excel'],
  gaps: [{ text: 'Tableau' }, { text: 'A/B тесты', critical: true }],
  requirements: ['SQL', 'Excel', 'Tableau', 'A/B тесты'],
  duties: [],
  savedAt: '',
  postedAt: '',
  text: 'Ищем аналитика. Требования: SQL, Excel, Tableau, A/B тесты',
  evidence: { Excel: 'Сводные таблицы в Excel' },
};
const R: Resume = {
  id: 'r1',
  title: 'Основное',
  fileName: 'cv',
  updatedAt: '',
  main: true,
  name: 'Иван Петров',
  role: 'Аналитик данных',
  city: 'Москва',
  email: '',
  summary: 'Аналитик с опытом SQL',
  experience: [
    {
      company: 'Бета',
      role: 'Стажёр',
      from: '2025-06-01',
      bullets: ['Писал запросы к базе', 'Собирал еженедельные отчёты для отдела закупок'],
    },
    {
      company: 'Гамма',
      role: 'Ассистент',
      from: '2024-01-01',
      to: '2024-12-01',
      bullets: ['Вёл таблицы в Excel'],
    },
  ],
  skills: ['Excel', 'SQL', 'Python'],
  education: 'ВШЭ',
  doubts: [],
};
const S: Session = {
  vacancyId: 'v1',
  resumeId: 'r1',
  lang: 'ru',
  answers: {
    Tableau: { kind: 'yes', text: 'Делал дашборд в Tableau на курсе' },
    'A/B тесты': { kind: 'no' },
  },
  edits: [],
};
const raw = (p: Partial<Raw> = {}): Raw => ({
  edits: [],
  skills: [],
  cover: '',
  message: '',
  about: '',
  qa: [],
  ...p,
});

beforeEach(() => askMock.mockReset());

describe('findMadeUp', () => {
  it('flags numbers, dates, skills, roles and verbs missing from the sources', () => {
    expect(
      findMadeUp(
        'Руководил командой и ускорил отчёты на 30% в 2023, внедрил Tableau',
        'Писал запросы',
        V,
      ),
    ).toStrictEqual([
      { kind: 'number', word: '30%' },
      { kind: 'date', word: '2023' },
      { kind: 'skill', word: 'Tableau' },
      { kind: 'verb', word: 'Руководил' },
      { kind: 'verb', word: 'ускорил' },
      { kind: 'verb', word: 'внедрил' },
    ]);
  });

  it('accepts facts that are in the sources, with spaced thousands', () => {
    expect(
      findMadeUp('Считал тест на 5 000 человек в SQL', 'A/B тест на 5000 человек, SQL', V),
    ).toStrictEqual([]);
  });

  it('flags a lead role', () => {
    expect(findMadeUp('Senior аналитик', 'аналитик', V)).toStrictEqual([
      { kind: 'role', word: 'Senior' },
    ]);
  });
});

describe('genderOf', () => {
  it('reads gender from past tense verbs', () => {
    expect(genderOf(R)).toBe('m');
    expect(
      genderOf({
        ...R,
        experience: [
          { ...R.experience[0], bullets: ['Писала запросы', 'Собирала отчёты', 'Вёл таблицы'] },
        ],
      }),
    ).toBe('f');
    expect(
      genderOf({ ...R, experience: [{ ...R.experience[0], bullets: ['SQL-запросы', 'Отчёты'] }] }),
    ).toBeNull();
  });
});

describe('settle', () => {
  it('keeps safe edits, drops made-up ones and orders skills', () => {
    const out = settle(
      raw({
        edits: [
          {
            section: 'experience',
            line: 1,
            job: 0,
            answer: 0,
            after: 'Писал SQL-запросы к базе',
            tell: 'Расскажите про запросы',
          },
          {
            section: 'experience',
            line: 2,
            job: 0,
            answer: 0,
            after: 'Собирал еженедельные отчёты для закупок и ускорил их на 50%',
            tell: '',
          },
          {
            section: 'experience',
            line: 0,
            job: 2,
            answer: 1,
            after: 'Сделал дашборд в Tableau на курсе',
            tell: '',
          },
          {
            section: 'summary',
            line: 0,
            job: 0,
            answer: 0,
            after: 'Аналитик: SQL и Excel',
            tell: '',
          },
          {
            section: 'experience',
            line: 3,
            job: 0,
            answer: 0,
            after: 'Совсем другое про космос',
            tell: '',
          },
          {
            section: 'experience',
            line: 0,
            job: 0,
            answer: 0,
            after: 'Новая строка без ответа',
            tell: '',
          },
          { section: 'experience', line: 1, job: 0, answer: 0, after: '', tell: '' },
        ],
        skills: ['sql', 'Excel', 'Tableau', 'SQL'],
        cover: 'Здравствуйте! Знаю SQL. Руководил отделом из 10 человек. Tableau пока не освоил.',
        message: 'Хочу к вам.',
        about: 'Аналитик.',
        qa: [
          { q: 'Почему мы?', a: 'Люблю SQL.' },
          { q: '', a: 'x' },
          { q: 'Опыт?', a: 'Внедрил Kafka.' },
        ],
      }),
      V,
      R,
      S,
    );
    expect(out.edits).toStrictEqual([
      {
        id: 'm0',
        section: 'experience',
        before: 'Писал запросы к базе',
        after: 'Писал SQL-запросы к базе',
        source: 'resume',
        sourceNote: 'Стажёр, Бета',
        state: 'pending',
        tell: 'Расскажите про запросы',
      },
      {
        id: 'm2',
        section: 'experience',
        before: '',
        after: 'Сделал дашборд в Tableau на курсе',
        job: 1,
        source: 'answer',
        sourceNote: 'Tableau',
        state: 'pending',
      },
      {
        id: 'm3',
        section: 'summary',
        before: 'Аналитик с опытом SQL',
        after: 'Аналитик: SQL и Excel',
        source: 'resume',
        sourceNote: 'О себе',
        state: 'pending',
      },
      {
        id: 'sk',
        section: 'skills',
        before: 'Excel, SQL, Python',
        after: 'SQL, Excel, Python',
        source: 'resume',
        sourceNote: 'Основное',
        state: 'pending',
      },
    ]);
    expect(out.dropped).toStrictEqual([
      {
        after: 'Собирал еженедельные отчёты для закупок и ускорил их на 50%',
        issues: [
          { kind: 'number', word: '50%' },
          { kind: 'verb', word: 'ускорил' },
        ],
      },
      { after: 'Внедрил Kafka.', issues: [{ kind: 'verb', word: 'Внедрил' }] },
      {
        after: 'Руководил отделом из 10 человек.',
        issues: [
          { kind: 'number', word: '10' },
          { kind: 'verb', word: 'Руководил' },
        ],
      },
    ]);
    expect(out.texts).toStrictEqual({
      cover: 'Здравствуйте! Знаю SQL. Tableau пока не освоил.',
      message: 'Хочу к вам.',
      about: 'Аналитик.',
      qa: [{ q: 'Почему мы?', a: 'Люблю SQL.' }],
    });
  });

  it('matches a rewrite to the closest line and skips duplicates and unchanged lines', () => {
    const out = settle(
      raw({
        edits: [
          {
            section: 'experience',
            line: 1,
            job: 0,
            answer: 0,
            after: 'Собирал еженедельные отчёты для отдела закупок в Excel',
            tell: '',
          },
          {
            section: 'experience',
            line: 2,
            job: 0,
            answer: 0,
            after: 'Собирал еженедельные отчёты для отдела закупок в SQL',
            tell: '',
          },
          {
            section: 'experience',
            line: 3,
            job: 0,
            answer: 0,
            after: 'Вёл таблицы в Excel.',
            tell: '',
          },
          {
            section: 'summary',
            line: 0,
            job: 0,
            answer: 0,
            after: 'аналитик с опытом sql',
            tell: '',
          },
        ],
      }),
      V,
      R,
      S,
    );
    expect(out.edits.map((e) => [e.id, e.before])).toStrictEqual([
      ['m0', 'Собирал еженедельные отчёты для отдела закупок'],
    ]);
    expect(out.dropped).toStrictEqual([]);
  });

  it('keeps the trailing dot style of the resume', () => {
    const dotted = {
      ...R,
      experience: [{ ...R.experience[0], bullets: ['Писал запросы к базе.'] }],
    };
    const out = settle(
      raw({
        edits: [
          {
            section: 'experience',
            line: 1,
            job: 0,
            answer: 0,
            after: 'Писал SQL-запросы к базе.',
            tell: '',
          },
        ],
      }),
      V,
      dotted,
      S,
    );
    expect(out.edits[0].after).toBe('Писал SQL-запросы к базе.');
    const bare = settle(
      raw({
        edits: [
          {
            section: 'experience',
            line: 1,
            job: 0,
            answer: 0,
            after: 'Писал SQL-запросы к базе.',
            tell: '',
          },
        ],
      }),
      V,
      R,
      S,
    );
    expect(bare.edits[0].after).toBe('Писал SQL-запросы к базе');
  });

  it('survives a malformed reply', () => {
    expect(
      settle({ edits: 'x', skills: null, qa: [null] } as unknown as Raw, V, R, S),
    ).toStrictEqual({
      edits: [],
      dropped: [],
      texts: { cover: '', message: '', about: '', qa: [] },
    });
    expect(settle(null as unknown as Raw, V, R, S).edits).toStrictEqual([]);
  });
});

describe('generatePackage', () => {
  it('builds the prompt from the vacancy, numbered lines and answers', async () => {
    reply(
      raw({
        edits: [
          {
            section: 'experience',
            line: 1,
            job: 0,
            answer: 0,
            after: 'Писал SQL-запросы к базе',
            tell: '',
          },
        ],
        cover: 'Здравствуйте!',
      }),
    );
    const progress: number[] = [];
    const out = await generatePackage(V, R, S, {
      via: 'local',
      onProgress: (p) => progress.push(p.step),
    });
    const a = askMock.mock.calls[0][0];
    expect(a).toMatchObject({
      task: 'adapt',
      maxTokens: 5000,
      name: 'Иван Петров',
      via: 'local',
      log: { kind: 'adapt', vars: { company: 'Альфа Лаб' } },
    });
    expect(a.system).toContain('мужском роде');
    expect(a.prompt).toContain('ВАКАНСИЯ: Junior Data Analyst, Альфа Лаб\nИщем аналитика.');
    expect(a.prompt).toContain(
      'Место 1: Стажёр, Бета (2025-06 – сейчас)\n  [1] Писал запросы к базе\n  [2] Собирал еженедельные отчёты для отдела закупок',
    );
    expect(a.prompt).toContain(
      'Место 2: Ассистент, Гамма (2024-01 – 2024-12)\n  [3] Вёл таблицы в Excel',
    );
    expect(a.prompt).toContain(
      'ОТВЕТЫ КАНДИДАТА:\n[1] Был ли опыт: Tableau? — Делал дашборд в Tableau на курсе',
    );
    expect(a.prompt).toContain('Опыта нет: A/B тесты. Не приписывай его.');
    a.onText?.('{"edits":[{"after":"a"},{"after":"b"}],"cover":"');
    expect(progress).toStrictEqual([4, 2]);
    expect(out.edits).toHaveLength(1);
    expect(out.texts.cover).toBe('Здравствуйте!');
  });

  it('says there are no answers and uses requirements without vacancy text', async () => {
    reply({});
    await generatePackage(
      { ...V, text: undefined },
      { ...R, experience: [] },
      { ...S, answers: {} },
    );
    const a = askMock.mock.calls[0][0];
    expect(a.prompt).toContain('Требования: SQL; Excel; Tableau; A/B тесты');
    expect(a.prompt).toContain('Ответов о пробелах нет.');
    expect(a.system).toContain('Род кандидата неизвестен');
  });

  it('passes the abort signal and model errors', async () => {
    const stop = new AbortController();
    askMock.mockRejectedValueOnce(new Error('timeout'));
    await expect(generatePackage(V, R, S, { signal: stop.signal })).rejects.toThrow('timeout');
    expect(askMock.mock.calls[0][0].signal).toBe(stop.signal);
  });
});

describe('rephrase', () => {
  const e: Edit = {
    id: 'm0',
    section: 'experience',
    before: 'Писал запросы к базе',
    after: 'Писал SQL-запросы к базе',
    source: 'resume',
    sourceNote: 'Стажёр, Бета',
    state: 'kept',
  };

  it('returns a new pending variant', async () => {
    reply({ after: ' Составлял SQL-запросы к базе ' });
    await expect(rephrase(e, V, R, S)).resolves.toStrictEqual({
      ...e,
      after: 'Составлял SQL-запросы к базе',
      state: 'pending',
    });
    expect(askMock.mock.calls[0][0].prompt).toBe(
      'Строка: Писал SQL-запросы к базе\nИсходная строка резюме: Писал запросы к базе\nВакансия: Junior Data Analyst',
    );
  });

  it.each([
    [{ after: 'Писал SQL-запросы к базе' }],
    [{ after: '' }],
    [{}],
    [{ after: 'Руководил базой на 40%' }],
  ])('returns null for %j', async (data) => {
    reply(data);
    await expect(rephrase(e, V, R, S)).resolves.toBeNull();
  });
});

describe('applyEdits', () => {
  it('applies live edits to lines, new lines, skills and summary', () => {
    const edits: Edit[] = [
      {
        id: 'a',
        section: 'experience',
        before: 'Писал запросы к базе',
        after: 'Писал SQL-запросы',
        source: 'resume',
        sourceNote: '',
        state: 'kept',
      },
      {
        id: 'b',
        section: 'experience',
        before: 'Вёл таблицы в Excel',
        after: 'Вёл сводные в Excel',
        source: 'resume',
        sourceNote: '',
        state: 'reverted',
      },
      {
        id: 'c',
        section: 'experience',
        before: '',
        after: 'Делал дашборд в Tableau',
        job: 1,
        source: 'answer',
        sourceNote: 'Tableau',
        state: 'pending',
      },
      {
        id: 'd',
        section: 'skills',
        before: '',
        after: 'SQL, Excel, Python',
        source: 'resume',
        sourceNote: '',
        state: 'pending',
      },
      {
        id: 'e',
        section: 'summary',
        before: '',
        after: 'Новый абзац',
        source: 'resume',
        sourceNote: '',
        state: 'pending',
      },
    ];
    const doc = applyEdits(R, edits);
    expect(doc.experience[0].bullets).toStrictEqual([
      'Писал SQL-запросы',
      'Собирал еженедельные отчёты для отдела закупок',
    ]);
    expect(doc.experience[1].bullets).toStrictEqual([
      'Вёл таблицы в Excel',
      'Делал дашборд в Tableau',
    ]);
    expect(doc.skills).toStrictEqual(['SQL', 'Excel', 'Python']);
    expect(doc.summary).toBe('Новый абзац');
    expect(R.experience[0].bullets[0]).toBe('Писал запросы к базе');
  });

  it('keeps the resume as is without edits', () => {
    expect(applyEdits({ ...R, summary: undefined }, [])).toStrictEqual({
      ...R,
      summary: undefined,
    });
  });
});

describe('coverLinks', () => {
  it('backs each requirement with evidence, a bullet, an answer or the skill list', () => {
    expect(
      coverLinks(
        { ...V, matched: ['Excel', 'запросы', 'Tableau', 'Python', 'Go'] },
        { ...R, skills: [...R.skills, 'Go'] },
        S,
      ),
    ).toStrictEqual([
      { req: 'Excel', fact: 'Сводные таблицы в Excel', source: 'resume' },
      { req: 'запросы', fact: 'Писал запросы к базе', where: 'Стажёр, Бета', source: 'resume' },
      { req: 'Tableau', fact: 'Делал дашборд в Tableau на курсе', source: 'answer' },
      { req: 'Python', source: 'skills' },
      { req: 'Go', source: 'skills' },
      { req: 'Tableau', fact: 'Делал дашборд в Tableau на курсе', source: 'answer' },
      { req: 'A/B тесты', source: 'none' },
    ]);
  });
});
