import { describe, it, expect } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { readStored } from '@/shared/lib/storage';
import {
  asksFor,
  counterAsk,
  FIELDS,
  netOf,
  parseOffer,
  setCurrent,
  useOfferPrefs,
  yearTax,
} from './offer';

const at = (y: number, m: number, d: number) => new Date(y, m - 1, d, 12).toISOString();

describe('parseOffer', () => {
  it('reads a full formal offer', () => {
    const text =
      'Оклад 150 000 рублей до вычета НДФЛ. Годовая премия до 20% от оклада. Испытательный срок 3 месяца. Ежегодный оплачиваемый отпуск 28 календарных дней. ДМС со стоматологией. Гибридный формат работы. Оформление по трудовому договору. Выход на работу 15.01.2027. Просим дать ответ до 25.12.2026.';
    expect(parseOffer(text)).toStrictEqual({
      text,
      salary: 150_000,
      gross: true,
      bonus: 0.2,
      probation: 3,
      vacation: 28,
      dms: true,
      format: 'hybrid',
      contract: 'tk',
      start: at(2027, 1, 15),
      deadline: at(2026, 12, 25),
    });
  });

  it('reads thousands, net pay, remote and self-employment', () => {
    const o = parseOffer(
      'Зарплата 120 тыс. на руки, работа удалённо, оформление как самозанятый. Отпуск 14 дней.',
    );
    expect(o).toMatchObject({
      salary: 120_000,
      gross: false,
      format: 'remote',
      contract: 'self',
      vacation: 14,
    });
    expect(o.probation).toBeUndefined();
    expect(o.dms).toBeUndefined();
  });

  it('detects contract kinds and office format', () => {
    expect(parseOffer('Работа через ИП, в офисе').contract).toBe('ip');
    expect(parseOffer('Работа через ИП, в офисе').format).toBe('office');
    expect(parseOffer('Договор ГПХ').contract).toBe('gph');
    expect(parseOffer('Типичный текст').contract).toBeUndefined();
  });

  it('expands a two digit year and defaults to the current year', () => {
    expect(parseOffer('Выход 01.02.27').start).toBe(at(2027, 2, 1));
    expect(parseOffer('Приступить 10.03').start).toBe(at(new Date().getFullYear(), 3, 10));
  });

  it('returns only the text when nothing is recognised', () => {
    const o = parseOffer('Спасибо за собеседование');
    expect(FIELDS.filter((k) => o[k] !== undefined)).toStrictEqual([]);
    expect(o.text).toBe('Спасибо за собеседование');
  });
});

describe('yearTax', () => {
  it('applies the progressive scale', () => {
    expect(yearTax(0)).toBe(0);
    expect(yearTax(2_400_000)).toBeCloseTo(312_000);
    expect(yearTax(3_000_000)).toBeCloseTo(402_000);
    expect(yearTax(60_000_000)).toBeCloseTo(11_602_000);
  });
});

describe('netOf', () => {
  it('is undefined without salary', () => {
    expect(netOf({})).toBeUndefined();
    expect(netOf({ salary: 0 })).toBeUndefined();
  });

  it('keeps net salary as is', () => {
    expect(netOf({ salary: 100_000, gross: false, bonus: 0.1 })).toStrictEqual({
      month: 100_000,
      year: 1_320_000,
      bonusNet: 120_000,
      taxRate: 0,
      flat: false,
    });
  });

  it('subtracts the progressive tax from gross salary', () => {
    expect(netOf({ salary: 100_000 })).toStrictEqual({
      month: 87_000,
      year: 1_044_000,
      bonusNet: 0,
      taxRate: 0.13,
      flat: false,
    });
    const n = netOf({ salary: 200_000, bonus: 0.5 })!;
    expect(n.year).toBe(3_108_000);
    expect(n.month).toBe(172_667);
    expect(n.bonusNet).toBe(1_036_000);
  });

  it('uses the flat rate for self-employment and ИП', () => {
    expect(netOf({ salary: 100_000, contract: 'self' })).toMatchObject({
      month: 94_000,
      flat: true,
      taxRate: 0.06,
    });
    expect(netOf({ salary: 100_000, contract: 'ip' })).toMatchObject({ month: 94_000, flat: true });
    expect(netOf({ salary: 100_000, contract: 'gph' })).toMatchObject({
      month: 87_000,
      flat: false,
    });
  });
});

describe('asksFor', () => {
  it('asks for everything that is missing', () => {
    expect(asksFor({})).toStrictEqual([
      'salary',
      'probation',
      'contract',
      'vacation',
      'format',
      'start',
    ]);
  });

  it('asks nothing for a complete fair offer', () => {
    expect(
      asksFor({
        salary: 1,
        gross: true,
        probation: 3,
        contract: 'tk',
        vacation: 28,
        format: 'office',
        start: 'x',
      }),
    ).toStrictEqual([]);
  });

  it('flags risks', () => {
    expect(
      asksFor({
        salary: 1,
        bonus: 0.1,
        probation: 6,
        contract: 'gph',
        format: 'remote',
        start: 'x',
      }),
    ).toStrictEqual(['gross', 'bonus', 'longProbation', 'notTk']);
    expect(
      asksFor({
        salary: 1,
        gross: false,
        probation: 1,
        contract: 'tk',
        vacation: 14,
        format: 'remote',
        start: 'x',
      }),
    ).toStrictEqual(['shortVacation']);
  });
});

describe('counterAsk', () => {
  it('needs a salary', () => {
    expect(counterAsk({}, { floor: 1 })).toBeUndefined();
  });

  it('prefers floor, then other offers, then range', () => {
    expect(counterAsk({ salary: 100_000 }, { floor: 123_001, otherBest: 200_000 })).toStrictEqual({
      sum: 125_000,
      basis: 'floor',
    });
    expect(counterAsk({ salary: 100_000 }, { floor: 90_000, otherBest: 112_000 })).toStrictEqual({
      sum: 115_000,
      basis: 'other',
    });
    expect(counterAsk({ salary: 100_000 }, { rangeTop: 200_000 })).toStrictEqual({
      sum: 115_000,
      basis: 'range',
    });
    expect(counterAsk({ salary: 100_000 }, { rangeTop: 104_000 })).toStrictEqual({
      sum: 105_000,
      basis: 'range',
    });
    expect(
      counterAsk({ salary: 100_000 }, { floor: 90_000, otherBest: 100_000, rangeTop: 100_000 }),
    ).toBeUndefined();
  });
});

describe('offer prefs', () => {
  it('stores the current salary', () => {
    const { result } = renderHook(() => useOfferPrefs());
    expect(result.current.current).toBeUndefined();
    act(() => setCurrent(90_000));
    expect(result.current.current).toBe(90_000);
    expect(readStored('offerPrefs', {})).toStrictEqual({ current: 90_000 });
    act(() => setCurrent(undefined));
    expect(result.current.current).toBeUndefined();
  });
});
