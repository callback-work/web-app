import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import {
  rankAdvice,
  recordAdvice,
  resetAdviceTally,
  resting,
  useAdviceTally,
  weight,
} from './weights';

const NOW = new Date('2026-12-18T12:00:00.000Z');

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(NOW);
  resetAdviceTally();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('weight and resting', () => {
  it('weights by done vs skipped with a neutral prior', () => {
    expect(weight(undefined)).toBe(0.5);
    expect(weight({ done: 2, skipped: 0 })).toBe(0.75);
    expect(weight({ done: 0, skipped: 2 })).toBe(0.25);
  });

  it('rests advice skipped three times and never done, for two weeks', () => {
    const t = { done: 0, skipped: 3, lastSkip: NOW.toISOString() };
    expect(resting(t)).toBe(true);
    expect(resting(t, NOW.getTime() + 14 * 86_400_000)).toBe(false);
    expect(resting({ ...t, done: 1 })).toBe(false);
    expect(resting({ ...t, skipped: 2 })).toBe(false);
    expect(resting({ done: 0, skipped: 3 })).toBe(false);
    expect(resting(undefined)).toBe(false);
  });
});

describe('recordAdvice', () => {
  it('tallies done and skipped with the skip time', () => {
    const { result } = renderHook(() => useAdviceTally());
    act(() => {
      recordAdvice('few', 'done');
      recordAdvice('few', 'skip');
      recordAdvice('late', 'skip');
    });
    expect(result.current).toStrictEqual({
      few: { done: 1, skipped: 1, lastSkip: NOW.toISOString() },
      late: { done: 0, skipped: 1, lastSkip: NOW.toISOString() },
    });
    act(() => resetAdviceTally());
    expect(result.current).toStrictEqual({});
  });
});

describe('rankAdvice', () => {
  it('drops resting kinds and sorts by weight keeping order on ties', () => {
    const advice = [{ kind: 'a' }, { kind: 'b' }, { kind: 'c' }, { kind: 'd' }];
    const kinds = {
      b: { done: 3, skipped: 0 },
      c: { done: 0, skipped: 3, lastSkip: NOW.toISOString() },
      d: { done: 0, skipped: 1 },
    };
    expect(rankAdvice(advice, kinds).map((x) => x.kind)).toStrictEqual(['b', 'a', 'd']);
    expect(rankAdvice(advice, {}).map((x) => x.kind)).toStrictEqual(['a', 'b', 'c', 'd']);
  });
});
