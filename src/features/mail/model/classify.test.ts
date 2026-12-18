import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { Application } from '@/shared/model/types';
import type { Ask, Answer } from '@/features/models/model/llm';
import type { TaskId } from '@/features/models/model/store';
import type { Letter } from './helper';

const ask = vi.fn<(a: Ask) => Promise<Answer<unknown>>>();
const routeFor = vi.fn<(task: TaskId) => string | null>(() => null);
vi.mock(import('@/features/models/model/llm'), () => ({
  ask: async <T>(a: Ask) => ask(a) as Promise<Answer<T>>,
}));
vi.mock(import('@/features/models/model/store'), () => ({
  routeFor: (t: TaskId) => routeFor(t),
}));

const { SURE, isFromBoard, knownCompany, relevant, readByRules, readByModel, modelReady } =
  await import('./classify');

const letter = (p: Partial<Letter> & { from?: Letter['from'] } = {}): Letter => ({
  id: 'l1',
  from: { name: 'Ирина', address: 'hr@company.example' },
  subject: 'Ваш отклик',
  text: 'Здравствуйте!',
  ...p,
});
const app = (company: string, archived = false): Application => ({
  id: `app-${company}`,
  company,
  title: 'Аналитик',
  city: '',
  source: 'site',
  status: 'sent',
  archived,
  history: [],
});

beforeEach(() => {
  ask.mockReset();
  routeFor.mockReset().mockReturnValue(null);
});

describe('isFromBoard', () => {
  it('knows job boards and their subdomains', () => {
    expect(isFromBoard(letter({ from: { address: 'noreply@hh.ru' } }))).toBe(true);
    expect(isFromBoard(letter({ from: { address: 'mail@news.LinkedIn.com' } }))).toBe(true);
    expect(isFromBoard(letter({ from: { address: 'hr@company.example' } }))).toBe(false);
    expect(isFromBoard(letter({ from: { address: 'broken' } }))).toBe(false);
  });

  it('does not match look-alike domains', () => {
    expect(isFromBoard(letter({ from: { address: 'x@nothh.ru' } }))).toBe(false);
  });
});

describe('knownCompany', () => {
  it('finds a company from the tracker in the letter', () => {
    expect(
      knownCompany(letter({ text: 'Команда Альфа Лаб благодарит вас' }), [app('Альфа Лаб')]),
    ).toBe('Альфа Лаб');
  });

  it('ignores too short names and prefers active and longer ones', () => {
    const apps = [app('Ab'), app('Север', true), app('Северный код')];
    expect(knownCompany(letter({ text: 'Северный код приглашает' }), apps)).toBe('Северный код');
    expect(knownCompany(letter({ text: 'Ab Ab Ab' }), apps)).toBeUndefined();
  });

  it('prefers an active application over an archived one', () => {
    const apps = [app('Северный код', true), app('Север')];
    expect(knownCompany(letter({ text: 'Северный код' }), apps)).toBe('Север');
  });
});

describe('relevant', () => {
  it('skips newsletters even from boards', () => {
    expect(
      relevant(
        letter({ subject: 'Новые вакансии для вас', from: { address: 'noreply@hh.ru' } }),
        [],
      ),
    ).toBe(false);
  });

  it('takes letters from boards, with job words or from known companies', () => {
    expect(
      relevant(
        letter({ subject: 'Привет', text: 'Как дела', from: { address: 'noreply@hh.ru' } }),
        [],
      ),
    ).toBe(true);
    expect(relevant(letter({ subject: 'Привет', text: 'Приглашаем на собеседование' }), [])).toBe(
      true,
    );
    expect(
      relevant(
        letter({
          subject: 'Привет',
          text: 'Ждём в офисе',
          from: { name: 'Альфа Лаб', address: 'a@x.example' },
        }),
        [app('Альфа Лаб')],
      ),
    ).toBe(true);
    expect(relevant(letter({ subject: 'Скидки', text: 'Купите пиццу' }), [])).toBe(false);
  });
});

describe('readByRules', () => {
  it.each([
    ['Мы готовы сделать вам предложение о работе.', 'offer'],
    ['К сожалению, мы выбрали другого кандидата.', 'rejected'],
    ['Высылаем тестовое задание, срок неделя.', 'test_task'],
    ['Собеседование назначено на 12 декабря.', 'interview'],
    ['Приглашаем вас на собеседование, выберите удобное время.', 'invited'],
    ['Мы получили ваш отклик и скоро ответим.', 'viewed'],
  ])('reads «%s» as %s', (text, status) => {
    expect(readByRules(letter({ subject: 'Отклик', text }), []).status).toBe(status);
  });

  it('returns none without a rule match', () => {
    expect(readByRules(letter({ text: 'Просто привет' }), [])).toStrictEqual({
      company: 'Ирина',
      role: '',
      status: 'none',
      quote: '',
      confidence: 0,
    });
  });

  it('quotes the sentence that matched', () => {
    const r = readByRules(
      letter({
        subject: 'Отклик',
        text: 'Добрый день. К сожалению, мы не готовы продолжить. Удачи!',
      }),
      [],
    );
    expect(r.quote).toBe('К сожалению, мы не готовы продолжить.');
    expect(r.confidence).toBe(0.5);
  });

  it('is more confident for a known company and leaves company empty for boards', () => {
    expect(
      readByRules(letter({ text: 'Альфа Лаб: к сожалению, отказ' }), [app('Альфа Лаб')]),
    ).toMatchObject({ company: 'Альфа Лаб', confidence: 0.7 });
    expect(
      readByRules(
        letter({ text: 'К сожалению, отказ', from: { name: 'hh.ru', address: 'noreply@hh.ru' } }),
        [],
      ),
    ).toMatchObject({ company: '', status: 'rejected' });
  });
});

describe('modelReady', () => {
  it('follows the route for the mail task', () => {
    expect(modelReady()).toBe(false);
    routeFor.mockReturnValue('key:k1:model');
    expect(modelReady()).toBe(true);
    expect(routeFor).toHaveBeenCalledWith('mail');
  });
});

describe('readByModel', () => {
  const answer = (data: Record<string, unknown>) => ({ data, model: 'm', ref: 'r', local: false });
  const long = `${'Здравствуйте, это длинное письмо о вашем отклике. '.repeat(150)}Финал.`;

  it('asks once for a short letter and normalizes the answer', async () => {
    ask.mockResolvedValue(
      answer({
        company: ' Альфа Лаб ',
        role: ' Аналитик ',
        status: 'invited',
        quote: ' Зовём ',
        confidence: 3,
      }),
    );
    const r = await readByModel(
      letter({ text: 'Приглашаем на собеседование' }),
      [app('Альфа Лаб'), app('Старая', true)],
      'Анна',
    );
    expect(r).toStrictEqual({
      company: 'Альфа Лаб',
      role: 'Аналитик',
      status: 'invited',
      quote: 'Зовём',
      confidence: 1,
    });
    expect(ask).toHaveBeenCalledOnce();
    const a = ask.mock.calls[0][0];
    expect(a).toMatchObject({
      task: 'mail',
      name: 'Анна',
      maxTokens: 400,
      log: { kind: 'mail', vars: { company: 'company.example' } },
    });
    expect(a.prompt).toContain('ОТКЛИКИ: Альфа Лаб');
    expect(a.prompt).not.toContain('Старая');
    expect(a.prompt).toContain('ОТ: Ирина <hr@company.example>');
  });

  it('says there are no applications yet and omits missing date', async () => {
    ask.mockResolvedValue(answer({ status: 'none', confidence: 0.1 }));
    await readByModel(letter({ from: { address: 'hr@company.example' } }), []);
    const prompt: string = ask.mock.calls[0][0].prompt;
    expect(prompt).toContain('ОТКЛИКИ: пока нет');
    expect(prompt).toContain('ОТ: hr@company.example');
    expect(prompt).not.toContain('ДАТА');
  });

  it('replaces unknown status with none and missing confidence with 0.5', async () => {
    ask.mockResolvedValue(answer({ company: null, status: 'hired', quote: 'x'.repeat(400) }));
    const r = await readByModel(letter(), []);
    expect(r).toMatchObject({ company: '', role: '', status: 'none', confidence: 0.5 });
    expect(r.quote).toHaveLength(300);
  });

  it('keeps the first answer for a long letter when sure', async () => {
    ask.mockResolvedValue(
      answer({ company: 'A', role: '', status: 'offer', quote: 'q', confidence: SURE }),
    );
    await readByModel(letter({ text: long }), []);
    expect(ask).toHaveBeenCalledOnce();
    expect(ask.mock.calls[0][0].prompt.split('ПИСЬМО:\n')[1]).toHaveLength(2000);
  });

  it('re-reads a long letter with 6000 chars when unsure', async () => {
    ask
      .mockResolvedValueOnce(
        answer({ company: 'A', role: '', status: 'offer', quote: 'q', confidence: SURE - 0.01 }),
      )
      .mockResolvedValueOnce(
        answer({ company: 'A', role: '', status: 'offer', quote: 'q', confidence: 0.95 }),
      );
    const r = await readByModel(letter({ text: long }), []);
    expect(ask).toHaveBeenCalledTimes(2);
    expect(ask.mock.calls[1][0].prompt.split('ПИСЬМО:\n')[1]).toHaveLength(6000);
    expect(r.confidence).toBe(0.95);
  });

  it('re-reads a long letter when the first answer is none', async () => {
    ask.mockResolvedValue(answer({ status: 'none', confidence: 0.99 }));
    await readByModel(letter({ text: long }), []);
    expect(ask).toHaveBeenCalledTimes(2);
  });

  it('passes model errors up', async () => {
    ask.mockRejectedValue(new Error('limit'));
    await expect(readByModel(letter(), [])).rejects.toThrow('limit');
  });
});
