import { describe, it, expect } from 'vitest';
import { checkHonesty, checkText, proofLines, unnamed } from './honesty';

describe('checkHonesty rules', () => {
  it('flags numbers, roles, strong verbs and buzzwords', () => {
    const found = checkHonesty([
      'Увеличил конверсию на 15% за 3 месяца',
      'Тимлид команды из 4 человек',
      'Стрессоустойчивый и коммуникабельный',
      'Писал запросы к базе',
      '  ',
    ]);
    expect(found).toStrictEqual([
      {
        line: 'Увеличил конверсию на 15% за 3 месяца',
        hits: [
          { word: '15%', kind: 'number' },
          { word: 'Увеличил', kind: 'verb' },
        ],
      },
      { line: 'Тимлид команды из 4 человек', hits: [{ word: 'Тимлид', kind: 'role' }] },
      {
        line: 'Стрессоустойчивый и коммуникабельный',
        hits: [
          { word: 'Стрессоустойчивый', kind: 'buzz' },
          { word: 'коммуникабельный', kind: 'buzz' },
        ],
      },
    ]);
  });

  it('catches money and times as numbers', () => {
    expect(
      checkHonesty(['Сэкономил 2 млн', 'Ускорил отчёт в 3 раза', 'Выручка 500 тыс. руб']).flatMap(
        (f) => f.hits.filter((h) => h.kind === 'number').map((h) => h.word),
      ),
    ).toStrictEqual(['2 млн', '3 раза', '500 тыс']);
  });

  it('marks skills that no line names as unchecked without a model', () => {
    const found = checkHonesty(['Собирал отчёты в Power BI'], ['Power BI', 'Tableau']);
    expect(found).toStrictEqual([
      { line: 'Tableau', hits: [{ word: 'Tableau', kind: 'unchecked' }] },
    ]);
  });

  it('uses context lines and aliases to find skills', () => {
    expect(
      checkHonesty(
        ['Писал скрипты на JS'],
        ['JavaScript', 'PostgreSQL', 'Kubernetes'],
        ['Деплой в k8s, база postgres'],
      ),
    ).toStrictEqual([]);
  });

  it('skips skills while proofs are pending', () => {
    expect(checkHonesty(['Работал'], ['Tableau'], [], 'pending')).toStrictEqual([]);
  });

  it('turns model proofs into findings', () => {
    const found = checkHonesty(['Работал'], ['Jest', 'Vitest', 'Docker', 'Figma'], [], {
      Jest: { status: 'vague', line: 'Настроил тесты' },
      Vitest: { status: 'none' },
      Docker: { status: 'shown', line: 'Собрал образ' },
    });
    expect(found).toStrictEqual([
      { line: 'Jest', hits: [{ word: 'Jest', kind: 'vague', where: 'Настроил тесты' }] },
      { line: 'Vitest', hits: [{ word: 'Vitest', kind: 'skill' }] },
    ]);
  });
});

describe('unnamed', () => {
  it('matches plurals, .js suffixes and bracketed spellings', () => {
    const lines = [
      'Делал dashboard в Tableau',
      'Писал на React и node',
      'Работал с A/B тестами',
      'Машинное обучение на курсе',
    ];
    expect(
      unnamed(lines, [
        'Dashboards',
        'React.js',
        'Node.js',
        'A/B',
        'ML (machine learning)',
        'Go',
        ' ',
      ]),
    ).toStrictEqual(['Go']);
  });

  it('accepts implied skills', () => {
    expect(unnamed(['Верстал лендинги'], ['HTML', 'CSS'])).toStrictEqual([]);
    expect(unnamed(['Разрабатывал интерфейсы на React'], ['JavaScript', 'Git'])).toStrictEqual([]);
    expect(unnamed(['Продавал'], ['HTML', 'Git'])).toStrictEqual(['HTML', 'Git']);
  });

  it('does not match inside other words', () => {
    expect(unnamed(['Golang-like код'], ['R'])).toStrictEqual(['R']);
  });
});

describe('proofLines', () => {
  it('collects role, summary, jobs and projects', () => {
    expect(
      proofLines({
        role: 'Аналитик',
        summary: ' ',
        experience: [
          {
            company: 'Альфа',
            role: 'Стажёр',
            from: '2025-01-01',
            about: 'Банк',
            bullets: ['Считал воронку'],
          },
        ],
        projects: [
          { title: 'Дашборд', role: 'Автор', text: 'Power BI', bullets: ['Собрал модель'] },
        ],
      }),
    ).toStrictEqual([
      'Аналитик',
      'Стажёр, Альфа',
      'Банк',
      'Считал воронку',
      'Дашборд. Автор. Power BI',
      'Собрал модель',
    ]);
  });
});

describe('checkText', () => {
  it('reads skills from a skills line and checks the rest', () => {
    const found = checkText('Руководил отделом\nСчитал отчёты в Excel\nНавыки: Excel; SQL, Python');
    expect(found.map((f) => [f.line, f.hits[0].kind])).toStrictEqual([
      ['Руководил отделом', 'verb'],
      ['SQL', 'unchecked'],
      ['Python', 'unchecked'],
    ]);
  });

  it('returns nothing for clean text', () => {
    expect(checkText('Писал запросы\nSkills: ')).toStrictEqual([]);
  });
});
