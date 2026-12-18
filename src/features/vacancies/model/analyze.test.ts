import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { Resume } from '@/shared/model/types';
import { ask } from '@/features/models/model/llm';
import { analyzeText, coverage, quickAnalyze, resumeText, scoreOf } from './analyze';
import type { Requirement } from './analyze';

vi.mock(import('@/features/models/model/llm'), () => ({ ask: vi.fn<typeof ask<any>>() }));
const askMock = vi.mocked(ask);
const reply = (data: unknown) =>
  askMock.mockResolvedValueOnce({ data, model: 'm', ref: 'local:m', local: true });

const R: Resume = {
  id: 'r1',
  title: 'CV',
  fileName: 'cv',
  updatedAt: '2026-01-01',
  main: true,
  name: 'Иван Петров',
  role: 'Аналитик данных',
  city: 'Москва',
  email: '',
  summary: 'Люблю цифры',
  experience: [
    {
      company: 'Альфа',
      role: 'Стажёр',
      from: '2025-06-01',
      bullets: ['Писал SQL-запросы', 'Собирал отчёты в Power BI'],
    },
  ],
  projects: [{ title: 'Дашборд', role: 'Автор', text: 'Учебный', bullets: ['Python'] }],
  skills: ['SQL', 'Python', 'Excel'],
  education: 'ВШЭ, 2026',
  extra: [{ label: 'Языки', text: 'Английский B2' }],
  doubts: [],
};

const VACANCY = `Junior аналитик данных
Компания: Альфа Лаб
Требования:
• SQL на уровне join и group by
• Python (pandas);
• Опыт A/B тестов
Будет плюсом:
— Tableau
Условия:
- ДМС
Ключевые навыки: Excel, Power BI, Git. Остальное по ходу`;

beforeEach(() => askMock.mockReset());

describe('resumeText', () => {
  it('flattens a resume for the prompt', () => {
    expect(resumeText(R)).toBe(
      [
        'Должность: Аналитик данных',
        'О себе: Люблю цифры',
        'Навыки: SQL, Python, Excel',
        'Опыт: Стажёр, Альфа (2025-06-01 – сейчас). Писал SQL-запросы; Собирал отчёты в Power BI',
        'Проект: Дашборд, Автор. Учебный; Python',
        'Образование: ВШЭ, 2026',
        'Языки: Английский B2',
      ].join('\n'),
    );
  });

  it('says there is no resume', () => {
    expect(resumeText()).toBe('Резюме нет.');
  });
});

describe('scoreOf and coverage', () => {
  const reqs: Requirement[] = [
    { text: 'SQL', must: true, have: 'yes', evidence: 'Писал SQL-запросы' },
    { text: 'Python', must: true, have: 'partly', evidence: 'Учебный проект' },
    { text: 'A/B', must: true, have: 'no', evidence: 'нигде' },
    { text: 'Tableau', must: false, have: 'no' },
  ];

  it('weights must-haves twice and partly as half', () => {
    expect(scoreOf(reqs)).toBe(43);
    expect(scoreOf([])).toBe(50);
    expect(scoreOf([{ must: false, have: 'yes' }])).toBe(100);
  });

  it('splits requirements into matched and gaps', () => {
    expect(coverage(reqs)).toStrictEqual({
      requirements: ['SQL', 'Python', 'A/B', 'Tableau'],
      matched: ['SQL'],
      gaps: [
        { text: 'Python', partly: true },
        { text: 'A/B', critical: true },
        { text: 'Tableau' },
      ],
      score: 43,
      evidence: { SQL: 'Писал SQL-запросы', Python: 'Учебный проект' },
    });
  });
});

describe('quickAnalyze', () => {
  it('reads must and nice sections and inline skill lists', () => {
    const reqs = quickAnalyze(VACANCY);
    expect(reqs.map((r) => [r.text, r.must])).toStrictEqual([
      ['SQL на уровне join и group by', true],
      ['Python (pandas)', true],
      ['Опыт A/B тестов', true],
      ['Tableau', false],
      ['Excel', false],
      ['Power BI', false],
      ['Git', false],
    ]);
    expect(reqs.every((r) => r.have === 'no')).toBe(true);
  });

  it('matches requirements against the resume', () => {
    const have = Object.fromEntries(quickAnalyze(VACANCY, R).map((r) => [r.text, r.have]));
    expect(have).toStrictEqual({
      'SQL на уровне join и group by': 'yes',
      'Python (pandas)': 'yes',
      'Опыт A/B тестов': 'no',
      Tableau: 'no',
      Excel: 'yes',
      'Power BI': 'yes',
      Git: 'no',
    });
  });

  it('gives partly when only some words match', () => {
    expect(quickAnalyze('Требования:\nОтчёты для бизнеса', R)[0].have).toBe('partly');
  });

  it('dedupes and caps at 20 requirements', () => {
    const lines = Array.from({ length: 30 }, (_, i) => `- навык номер ${i}`);
    expect(quickAnalyze(`Требования:\n- SQL\n- sql\n${lines.join('\n')}`)).toHaveLength(20);
    expect(quickAnalyze('Требования:\n- SQL\n- sql').map((r) => r.text)).toStrictEqual(['SQL']);
  });

  it('finds nothing in text without sections', () => {
    expect(quickAnalyze('Просто текст про компанию без требований')).toStrictEqual([]);
  });
});

describe('analyzeText', () => {
  it('sends the vacancy and resume and cleans the reply', async () => {
    reply({
      title: ' Junior аналитик ',
      company: 'Альфа Лаб',
      city: '',
      format: 'remote',
      salaryFrom: 90_000.4,
      salaryTo: 0,
      duties: [' Отчёты ', ''],
      requirements: [
        { text: 'SQL', must: true, have: 'yes', evidence: ' Писал SQL ' },
        { text: 'sql', must: true, have: 'yes', evidence: '' },
        { text: 'Tableau (будет плюсом)', must: false, have: 'maybe', evidence: '' },
        { text: ' ', must: true, have: 'no' },
        null,
      ],
    });
    const p = await analyzeText(`  ${VACANCY}  `, R, 'Альфа Лаб');
    expect(p).toStrictEqual({
      title: 'Junior аналитик',
      company: 'Альфа Лаб',
      city: '',
      format: 'remote',
      salaryFrom: 90_000,
      salaryTo: null,
      duties: ['Отчёты'],
      requirements: [
        { text: 'SQL', must: true, have: 'yes', evidence: 'Писал SQL' },
        { text: 'Tableau', must: false, have: 'no', evidence: undefined },
      ],
    });
    const a = askMock.mock.calls[0][0];
    expect(a.prompt).toBe(`ВАКАНСИЯ:\n${VACANCY}\n\nРЕЗЮМЕ КАНДИДАТА:\n${resumeText(R)}`);
    expect(a).toMatchObject({
      task: 'analyze',
      name: 'Иван Петров',
      log: { kind: 'analyze', vars: { company: 'Альфа Лаб' } },
    });
  });

  it('marks everything missing without a resume', async () => {
    reply({ title: 'x', requirements: [{ text: 'SQL', must: false, have: 'yes' }] });
    const p = await analyzeText('text', undefined);
    expect(p.requirements).toStrictEqual([
      { text: 'SQL', must: false, have: 'no', evidence: undefined },
    ]);
    expect(askMock.mock.calls[0][0].prompt).toContain('Резюме нет.');
    expect(askMock.mock.calls[0][0].log.vars).toBeUndefined();
  });

  it('survives an empty reply', async () => {
    reply({});
    await expect(analyzeText('text', R)).resolves.toStrictEqual({
      title: '',
      company: '',
      city: '',
      format: 'unknown',
      salaryFrom: null,
      salaryTo: null,
      duties: [],
      requirements: [],
    });
  });

  it('cuts long vacancies', async () => {
    reply({});
    await analyzeText('а'.repeat(20_000), R);
    expect(askMock.mock.calls[0][0].prompt.indexOf('\n\nРЕЗЮМЕ')).toBe(
      'ВАКАНСИЯ:\n'.length + 12_000,
    );
  });
});
