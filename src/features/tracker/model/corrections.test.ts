import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { outbox } from '@/features/privacy/model/outbox';
import {
  correctionsStore,
  phraseOf,
  removeRule,
  reportMistake,
  ruleFor,
  sentenceOf,
} from './corrections';
import type { Correction } from './corrections';

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-18T10:00:00.000Z'));
  correctionsStore.set({ list: [] });
  outbox.set({ list: [] });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('sentenceOf / phraseOf', () => {
  it('picks the longest sentence without quotes, capped at 80 chars', () => {
    expect(sentenceOf('Привет. «К сожалению, мы выбрали другого кандидата»! Удачи')).toBe(
      'К сожалению, мы выбрали другого кандидата',
    );
    expect(sentenceOf('a'.repeat(100))).toHaveLength(80);
    expect(sentenceOf('')).toBe('');
    expect(phraseOf('Мы Выбрали ДРУГОГО кандидата.')).toBe('мы выбрали другого кандидата');
  });
});

describe('ruleFor', () => {
  const c = (p: Partial<Correction>): Correction => ({
    at: '1',
    company: 'Acme',
    was: 'viewed',
    now: 'rejected',
    quote: 'Мы выбрали другого кандидата',
    ...p,
  });

  it('finds the latest rule whose phrase occurs in the text', () => {
    const list = [c({ at: '1', now: 'rejected' }), c({ at: '2', now: 'invited' })];
    expect(ruleFor('Добрый день! «Мы выбрали другого кандидата» на эту роль', list)?.at).toBe('2');
  });

  it('skips rules without quote, with none, or too short phrases', () => {
    expect(ruleFor('мы выбрали другого кандидата', [c({ quote: undefined })])).toBeUndefined();
    expect(ruleFor('мы выбрали другого кандидата', [c({ now: 'none' })])).toBeUndefined();
    expect(ruleFor('коротко тут', [c({ quote: 'коротко' })])).toBeUndefined();
    expect(ruleFor('совсем другой текст письма', [c({})])).toBeUndefined();
  });

  it('reads the store by default', () => {
    correctionsStore.set({ list: [c({ at: 'store' })] });
    expect(ruleFor('мы выбрали другого кандидата')?.at).toBe('store');
  });
});

describe('reportMistake / removeRule', () => {
  it('stores the correction and logs only statuses when not shared', () => {
    reportMistake({
      company: 'Acme',
      was: 'viewed',
      now: 'rejected',
      quote: 'Пишите на hr@acme.ru',
    });
    expect(correctionsStore.get().list).toStrictEqual([
      {
        company: 'Acme',
        was: 'viewed',
        now: 'rejected',
        quote: 'Пишите на hr@acme.ru',
        at: '2026-12-18T10:00:00.000Z',
      },
    ]);
    const sent = outbox.get().list[0];
    expect(sent).toMatchObject({
      kind: 'corrections',
      removed: [],
      vars: { company: 'Acme' },
      sent: 'Было: viewed, стало: rejected',
    });
  });

  it('sends an anonymized quote when shared', () => {
    reportMistake({
      company: 'Acme',
      was: 'viewed',
      now: 'none',
      quote: 'Пишите на hr@acme.ru',
      shared: true,
    });
    const sent = outbox.get().list[0];
    expect(sent.removed).toStrictEqual(['email']);
    expect(sent.sent).toBe('Было: viewed, стало: none. Письмо: Пишите на [почта]');
  });

  it('removes a rule by its time', () => {
    correctionsStore.set({
      list: [
        { at: 'a', company: 'A', was: 'sent', now: 'viewed' },
        { at: 'b', company: 'B', was: 'sent', now: 'viewed' },
      ],
    });
    removeRule('a');
    expect(correctionsStore.get().list.map((x) => x.at)).toStrictEqual(['b']);
  });
});
