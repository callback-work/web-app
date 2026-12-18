import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { TFunction } from 'i18next';
import '@/app/i18n';
import { i18next } from '@/shared/i18n';
import { makeFormat } from '@/shared/lib/intl';
import type { Application } from '@/shared/model/types';
import { nextText } from '../model/nextText';
import { personOf } from '../model/person';

const NOW = new Date(2026, 11, 18, 12);
const f = makeFormat('ru-RU');
const t = i18next.t.bind(i18next) as TFunction;
const app = (p: Partial<Application>): Application => ({
  id: 'a',
  company: 'Acme',
  title: 'Analyst',
  city: '',
  source: 'hh',
  status: 'sent',
  archived: false,
  history: [{ status: 'sent', at: new Date(2026, 11, 17, 12).toISOString(), source: 'manual' }],
  next: { kind: 'wait' },
  ...p,
});

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(NOW);
});

afterEach(() => {
  vi.useRealTimers();
});

describe('nextText', () => {
  it('describes the next move for each kind', () => {
    expect(nextText(app({ status: 'saved' }), t, f)).toBe('Ещё не откликнулись');
    expect(nextText(app({}), t, f)).toBe('Ждём ответа');
    expect(
      nextText(
        app({
          next: { kind: 'choose_time' },
          interview: {
            options: [new Date(2026, 11, 23).toISOString(), new Date(2026, 11, 24).toISOString()],
          },
        }),
        t,
        f,
      ),
    ).toBe('Выбрать время: 23 декабря и 24 декабря');
    expect(
      nextText(
        app({
          status: 'test_task',
          next: { kind: 'test' },
          testTask: { due: new Date(2026, 11, 21).toISOString(), brief: '' },
        }),
        t,
        f,
      ),
    ).toBe('Сдать тестовое до 21 декабря');
    expect(nextText(app({ needsReview: true }), t, f)).toBe('Подтвердить, что это отказ');
    expect(
      nextText(
        app({
          status: 'interview',
          next: { kind: 'prepare' },
          interview: { at: new Date(2026, 11, 23, 15).toISOString() },
        }),
        t,
        f,
      ),
    ).toBe('Подготовиться к встрече среда, 23 декабря, 15:00');
    expect(
      nextText(
        app({
          history: [
            { status: 'sent', at: new Date(2026, 11, 8, 12).toISOString(), source: 'manual' },
          ],
        }),
        t,
        f,
      ),
    ).toBe('Напомнить о себе: 10 дней тишины');
    expect(nextText(app({ status: 'offer', next: { kind: 'offer' } }), t, f)).toBe(
      'Ответить на оффер',
    );
  });

  it('falls back to the due date of next for a test without a task', () => {
    expect(
      nextText(
        app({
          status: 'test_task',
          next: { kind: 'test', due: new Date(2026, 11, 25).toISOString() },
        }),
        t,
        f,
      ),
    ).toBe('Сдать тестовое до 25 декабря');
  });
});

describe('personOf', () => {
  it('prefers the structured person', () => {
    expect(personOf(app({ person: { name: 'Анна' }, contact: 'Ольга' }))).toStrictEqual({
      name: 'Анна',
    });
  });

  it('parses a legacy contact line', () => {
    expect(personOf(app({ contact: 'Ольга, HR · olga@pixel.ru' }))).toStrictEqual({
      name: 'Ольга',
      role: 'HR',
      email: 'olga@pixel.ru',
      prefer: 'email',
    });
    expect(personOf(app({ contact: 'Анна' }))).toStrictEqual({
      name: 'Анна',
      role: undefined,
      email: undefined,
      prefer: undefined,
    });
    expect(personOf(app({ contact: 'hr@acme.ru' }))).toStrictEqual({
      name: 'hr@acme.ru',
      role: undefined,
      email: 'hr@acme.ru',
      prefer: 'email',
    });
  });

  it('is undefined without contact', () => {
    expect(personOf(app({}))).toBeUndefined();
  });
});
