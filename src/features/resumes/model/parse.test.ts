import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ApiError } from '@/shared/api/client';
import { ask } from '@/features/models/model/llm';
import { absoluteDates, parseResume, progressOf, pullContacts } from './parse';

vi.mock(import('@/features/models/model/llm'), () => ({ ask: vi.fn<typeof ask>() as typeof ask }));
const askMock = vi.mocked(ask);
const reply = (data: unknown) =>
  askMock.mockResolvedValueOnce({ data, model: 'm', ref: 'local:m', local: true });

const TEXT = `Иван Петров
Аналитик данных
ivan.petrov@mail.ru · +7 (999) 123-45-67
https://github.com/ivanp, t.me/ivanp

Опыт: Альфа Лаб, аналитик, прошлым летом.`;

beforeEach(() => askMock.mockReset());

describe('pullContacts', () => {
  it('finds name, email, phone and links and cuts them from the text', () => {
    const { contacts, rest } = pullContacts(TEXT);
    expect(contacts).toStrictEqual({
      name: 'Иван Петров',
      email: 'ivan.petrov@mail.ru',
      phone: '+7 (999) 123-45-67',
      links: [
        { label: 'GitHub', url: 'https://github.com/ivanp' },
        { label: 'Telegram', url: 'https://t.me/ivanp' },
      ],
    });
    expect(rest).toContain('[почта] · [телефон]');
    expect(rest).toContain('[ссылка], [ссылка]');
    expect(rest).not.toMatch(/ivan|999/);
  });

  it('does not take a role line for a name', () => {
    expect(pullContacts('Junior Data Analyst\nОпыт работы').contacts.name).toBeUndefined();
    expect(pullContacts('Мария Иванова\nАналитик').contacts.name).toBe('Мария Иванова');
  });

  it('ignores short digit runs as phones and labels unknown sites by host', () => {
    const { contacts } = pullContacts('Звоните 123-45-67\nСайт: www.example.com/me');
    expect(contacts.phone).toBeUndefined();
    expect(contacts.links).toStrictEqual([
      { label: 'example.com', url: 'https://www.example.com/me' },
    ]);
  });

  it('returns empty contacts for plain text', () => {
    expect(pullContacts('просто текст')).toStrictEqual({
      contacts: { name: undefined, email: undefined, phone: undefined, links: [] },
      rest: 'просто текст',
    });
  });
});

describe('absoluteDates', () => {
  it('turns relative dates into years and records doubts', () => {
    const now = new Date(2026, 9, 10);
    const { text, doubts } = absoluteDates(
      'Прошлым летом стажировался, в прошлом году учился, в этом году работаю',
      now,
    );
    expect(text).toBe('летом 2026 стажировался, в 2025 году учился, в 2026 году работаю');
    expect(doubts).toStrictEqual([
      '«Прошлым летом» прочитали как «летом 2026»',
      '«в этом году» прочитали как «в 2026 году»',
      '«в прошлом году» прочитали как «в 2025 году»',
    ]);
  });

  it('takes last year summer before June and last winter before December', () => {
    const { text } = absoluteDates(
      'этим летом, прошлой зимой, в позапрошлом году',
      new Date(2026, 2, 1),
    );
    expect(text).toBe('летом 2025, зимой 2025, в 2024 году');
  });

  it('keeps text without relative dates', () => {
    expect(absoluteDates('2023–2024')).toStrictEqual({ text: '2023–2024', doubts: [] });
  });
});

describe('progressOf', () => {
  it('follows the last key seen in the stream', () => {
    expect(progressOf('')).toStrictEqual({ step: 'experience', jobs: 0 });
    expect(progressOf('{"role":"x","experience":[{"company":"A"},{"company":"B"}')).toStrictEqual({
      step: 'experience',
      jobs: 2,
    });
    expect(progressOf('{"experience":[],"projects":[]')).toStrictEqual({ step: 'more', jobs: 0 });
    expect(progressOf('{"educations":[],"skills":["SQL"]')).toStrictEqual({
      step: 'skills',
      jobs: 0,
    });
  });
});

describe('parseResume', () => {
  it('asks the model without contacts and cleans the reply', async () => {
    reply({
      role: 'аналитик данных',
      city: ' Москва ',
      summary: '',
      experience: [
        {
          company: 'Альфа Лаб',
          role: 'стажёр',
          from: '2025-06',
          to: '2025-08',
          place: 'Москва',
          about: '',
          bullets: [' Собирал отчёты ', ''],
        },
        {
          company: 'Бета',
          role: 'аналитик',
          from: '2024',
          to: '',
          place: '',
          about: 'Финтех',
          bullets: [],
        },
        { company: '', role: '', from: '', to: '', place: '', about: '', bullets: ['пусто'] },
      ],
      projects: [
        { title: 'Дашборд', role: '', period: '2024', text: 'Учебный', bullets: ['Power BI'] },
        { title: '', role: '', period: '', text: '', bullets: [] },
      ],
      educations: [
        { place: 'НИУ ВШЭ', field: 'Прикладная математика', degree: 'bachelor', year: 2026 },
        { place: 'Курсы', field: '', degree: 'weird', year: 1900 },
        { place: '', field: 'x', degree: '', year: null },
      ],
      skills: ['SQL', ' SQL', 'Python', ''],
      extra: [
        { label: 'Языки', text: 'Английский B2' },
        { label: '', text: 'x' },
      ],
      doubts: ['Лето 2025 прочитали как июнь–август 2025'],
    });
    const steps: string[] = [];
    const r = await parseResume(TEXT, 'text', (p) => steps.push(p.step));
    const a = askMock.mock.calls[0][0];
    expect(a).toMatchObject({
      task: 'analyze',
      maxTokens: 6000,
      name: 'Иван Петров',
      log: { kind: 'resume' },
    });
    expect(a.prompt).not.toMatch(/ivan|999|github/);
    expect(a.prompt).toContain('летом');
    expect(a.system).toContain('Сохраняй формулировки кандидата');
    expect(steps).toStrictEqual(['contacts']);
    a.onText?.('{"experience":[{"company":"A"');
    expect(steps).toStrictEqual(['contacts', 'experience']);
    expect(r).toStrictEqual({
      name: 'Иван Петров',
      role: 'Аналитик данных',
      city: 'Москва',
      email: 'ivan.petrov@mail.ru',
      phone: '+7 (999) 123-45-67',
      links: [
        { label: 'GitHub', url: 'https://github.com/ivanp' },
        { label: 'Telegram', url: 'https://t.me/ivanp' },
      ],
      experience: [
        {
          company: 'Альфа Лаб',
          role: 'Стажёр',
          from: '2025-06-01',
          to: '2025-08-01',
          place: 'Москва',
          bullets: ['Собирал отчёты'],
        },
        { company: 'Бета', role: 'Аналитик', from: '2024-01-01', about: 'Финтех', bullets: [] },
      ],
      projects: [{ title: 'Дашборд', period: '2024', text: 'Учебный', bullets: ['Power BI'] }],
      extra: [{ label: 'Языки', text: 'Английский B2' }],
      skills: ['SQL', 'Python'],
      education: 'НИУ ВШЭ, Прикладная математика, 2026; Курсы',
      educations: [
        { place: 'НИУ ВШЭ', field: 'Прикладная математика', degree: 'bachelor', year: 2026 },
        { place: 'Курсы', field: '' },
      ],
      doubts: [
        expect.stringContaining('прошлым летом'),
        'Лето 2025 прочитали как июнь–август 2025',
      ],
    });
  });

  it('uses the story prompt for a story', async () => {
    reply({});
    await parseResume('Учился в ВШЭ, делал отчёты', 'story');
    expect(askMock.mock.calls[0][0].system).toContain('Кандидат рассказал о себе своими словами');
    expect(askMock.mock.calls[0][0].onText).toBeUndefined();
  });

  it('survives an empty or malformed reply', async () => {
    reply({
      experience: 'нет',
      skills: null,
      educations: [null],
      projects: [{}],
      extra: 'x',
      doubts: 5,
    });
    await expect(parseResume('Мария Иванова\nтекст резюме', 'text')).resolves.toStrictEqual({
      name: 'Мария Иванова',
      role: '',
      city: '',
      email: '',
      experience: [],
      skills: [],
      education: '',
      educations: [],
      doubts: [],
    });
  });

  it('cuts very long text before sending', async () => {
    reply({});
    await parseResume('а'.repeat(30_000), 'text');
    expect(askMock.mock.calls[0][0].prompt).toHaveLength(20_000);
  });

  it('passes model errors through', async () => {
    askMock.mockRejectedValueOnce(new ApiError('nomodel'));
    await expect(parseResume('text', 'text')).rejects.toMatchObject({ code: 'nomodel' });
  });
});
