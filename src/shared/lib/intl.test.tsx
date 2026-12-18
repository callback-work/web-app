import { describe, expect, it } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import '@/app/i18n';
import { i18next } from '@/shared/i18n';
import { addDays, at, makeFormat, useFormat } from './intl';

const nb = (s: string) => s.replaceAll(/[  ]/g, ' ');

describe('makeFormat ru', () => {
  const f = makeFormat('ru-RU');
  const d = new Date(2026, 2, 9, 14, 5);

  it('formats dates and times', () => {
    expect(f.locale).toBe('ru-RU');
    expect(f.day(d)).toBe('9 марта');
    expect(f.dayLong(d)).toBe('понедельник, 9 марта');
    expect(f.dayShort(d)).toBe('9 мар.');
    expect(f.time(d)).toBe('14:05');
    expect(f.dayTime(d)).toBe('понедельник, 9 марта, 14:05');
    expect(f.weekday(d)).toMatch(/^пн, 9 мар/);
    expect(f.day(d.toISOString())).toBe('9 марта');
  });

  it('formats numbers, money, percent, lists and sizes', () => {
    expect(nb(f.number(1_234_567))).toBe('1 234 567');
    expect(nb(f.rub(90_000))).toBe('90 000 ₽');
    expect(nb(f.percent(0.456))).toBe('46 %');
    expect(f.list(['а', 'б', 'в'])).toBe('а, б и в');
    expect(nb(f.gigabytes(1.25))).toMatch(/^1,3 ГБ$/);
  });

  it('capitalises', () => {
    expect(f.cap('вчера')).toBe('Вчера');
    expect(f.cap('')).toBe('');
  });

  it('describes days relative to now ignoring time of day', () => {
    const now = new Date(2026, 2, 9, 23, 0);
    expect(f.relDays(new Date(2026, 2, 9, 1, 0), now)).toBe('сегодня');
    expect(f.relDays(new Date(2026, 2, 8, 23, 59), now)).toBe('вчера');
    expect(f.relDays(new Date(2026, 2, 10, 0, 1), now)).toBe('завтра');
    expect(f.relDays(new Date(2026, 2, 14), now)).toBe('через 5 дней');
  });

  it('counts whole days between dates, never negative', () => {
    expect(f.daysBetween('2026-03-01T00:00:00Z', '2026-03-04T00:00:00Z')).toBe(3);
    expect(f.daysBetween('2026-03-04T00:00:00Z', '2026-03-01T00:00:00Z')).toBe(0);
    expect(f.daysBetween(addDays(-2))).toBe(2);
  });
});

describe('makeFormat en', () => {
  const f = makeFormat('en-GB');

  it('uses english rules', () => {
    const d = new Date(2026, 2, 9, 14, 5);
    expect(f.day(d)).toBe('9 March');
    expect(f.list(['a', 'b', 'c'])).toBe('a, b and c');
    expect(f.number(1_234_567)).toBe('1,234,567');
    expect(f.relDays(new Date(2026, 2, 8), d)).toBe('yesterday');
  });
});

describe('addDays and at', () => {
  it('adds whole days', () => {
    const base = new Date('2026-01-31T10:00:00Z');
    expect(addDays(1, base).toISOString()).toBe('2026-02-01T10:00:00.000Z');
    expect(addDays(-31, base).toISOString()).toBe('2025-12-31T10:00:00.000Z');
  });

  it('builds a local time n days from today', () => {
    const v = new Date(at(2, 9, 30));
    const want = addDays(2);
    expect(v.getDate()).toBe(want.getDate());
    expect([v.getHours(), v.getMinutes(), v.getSeconds()]).toStrictEqual([9, 30, 0]);
    expect(new Date(at(0, 8)).getMinutes()).toBe(0);
  });
});

describe('useFormat', () => {
  it('follows the i18n language', async () => {
    const { result } = renderHook(() => useFormat());
    expect(result.current.locale).toBe('ru-RU');
    const first = result.current;
    await act(async () => i18next.changeLanguage('en'));
    expect(result.current.locale).toBe('en-GB');
    expect(result.current).not.toBe(first);
    await act(async () => i18next.changeLanguage('ru'));
    expect(result.current.locale).toBe('ru-RU');
  });
});
