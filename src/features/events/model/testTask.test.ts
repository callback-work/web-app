import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import {
  daysLeft,
  estimate,
  HOURS_A_DAY,
  OVERHEAD,
  planDays,
  questionsFor,
  setTestChecks,
  splitBrief,
  useTestChecks,
} from './testTask';

const NOW = new Date('2026-12-18T10:00:00.000Z');
const inDays = (n: number) => new Date(NOW.getTime() + n * 86_400_000).toISOString();
const labels = { read: 'Прочитать', check: 'Проверить' };

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(NOW);
});

afterEach(() => {
  vi.useRealTimers();
});

describe('splitBrief', () => {
  it('splits by lines, separators and «и», dropping list markers and short bits', () => {
    expect(
      splitBrief('1. Написать SQL-запрос\n- Построить дашборд; сделать выводы, ок'),
    ).toStrictEqual(['Написать SQL-запрос', 'Построить дашборд', 'сделать выводы']);
    expect(splitBrief('SQL-запросы к базе заказов и короткий вывод в Excel')).toStrictEqual([
      'SQL-запросы к базе заказов',
      'короткий вывод в Excel',
    ]);
    expect(splitBrief('')).toStrictEqual([]);
  });
});

describe('estimate', () => {
  it('detects kinds, halves short work and sizes an evening', () => {
    const e = estimate('SQL-запросы к базе заказов и короткий вывод в Excel');
    expect(e.parts).toStrictEqual([
      { text: 'SQL-запросы к базе заказов', kind: 'sql', hours: 2 },
      { text: 'Короткий вывод в Excel', kind: 'sheet', hours: 1 },
    ]);
    expect(e.hours).toBe(4);
    expect(e.size).toBe('evening');
  });

  it('sizes a day and a big task', () => {
    expect(estimate('Дашборд по продажам; презентация для команды').size).toBe('day');
    const big = estimate('Дашборд в Tableau; Python-скрипт выгрузки; макет в Figma');
    expect(big.parts.map((p) => p.kind)).toStrictEqual(['dash', 'code', 'design']);
    expect(big.hours).toBe(12);
    expect(big.size).toBe('big');
  });

  it('falls back to other and keeps only the overhead for an empty brief', () => {
    expect(estimate('Подумать хорошенько').parts[0]).toStrictEqual({
      text: 'Подумать хорошенько',
      kind: 'other',
      hours: 2,
    });
    expect(estimate('')).toStrictEqual({ parts: [], hours: OVERHEAD, size: 'evening' });
  });
});

describe('daysLeft', () => {
  it('rounds up, never goes below zero and is undefined without due', () => {
    expect(daysLeft(inDays(2.2))).toBe(3);
    expect(daysLeft(inDays(-1))).toBe(0);
    expect(daysLeft(undefined)).toBeUndefined();
    expect(daysLeft(inDays(1), new Date(inDays(1)))).toBe(0);
  });
});

describe('questionsFor', () => {
  it('always asks about format and criteria', () => {
    expect(questionsFor('Сделать макет', 2, undefined)).toStrictEqual(['format', 'criteria']);
  });

  it('asks for data unless it is attached', () => {
    expect(questionsFor('Запросы к базе заказов', 2, undefined)).toContain('data');
    expect(questionsFor('Данные во вложении', 2, undefined)).not.toContain('data');
  });

  it('asks about scope for big tasks and time when it does not fit', () => {
    expect(questionsFor('x', 9, undefined)).toContain('scope');
    expect(questionsFor('x', 4, 2)).toContain('time');
    expect(questionsFor('x', HOURS_A_DAY, 2)).not.toContain('time');
    expect(questionsFor('x', 4, 10)).not.toContain('time');
  });
});

describe('planDays', () => {
  const parts = estimate('SQL-запросы к базе заказов и короткий вывод в Excel').parts;

  it('lists steps in order without a due date', () => {
    expect(planDays(parts, undefined, labels)).toStrictEqual([
      { items: ['Прочитать', 'SQL-запросы к базе заказов', 'Короткий вывод в Excel', 'Проверить'] },
    ]);
  });

  it('spreads steps over the days before the deadline', () => {
    const plan = planDays(parts, inDays(3), labels);
    expect(plan.map((d) => d.items)).toStrictEqual([
      ['Прочитать', 'SQL-запросы к базе заказов'],
      ['Короткий вывод в Excel', 'Проверить'],
    ]);
    expect(plan[0].date!.toDateString()).toBe(NOW.toDateString());
    expect(plan[1].date!.getTime() - plan[0].date!.getTime()).toBe(86_400_000);
  });

  it('packs everything into one day when the deadline is tomorrow or past', () => {
    expect(planDays(parts, inDays(1), labels)).toHaveLength(1);
    expect(planDays(parts, inDays(-2), labels)[0].items).toHaveLength(4);
  });
});

describe('test checks store', () => {
  it('keeps checks per application', () => {
    const { result } = renderHook(() => [useTestChecks('a'), useTestChecks('b')]);
    expect(result.current).toStrictEqual([[], []]);
    act(() => setTestChecks('a', ['summary', 'own']));
    expect(result.current).toStrictEqual([['summary', 'own'], []]);
  });
});
