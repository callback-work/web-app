import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { debriefStore, lines, saveDebrief, useDebriefs } from './debrief';

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-18T10:00:00.000Z'));
  debriefStore.set({ list: [] });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('lines', () => {
  it('splits text into trimmed non-empty lines', () => {
    expect(lines(' SQL \n\n  оконные функции\n')).toStrictEqual(['SQL', 'оконные функции']);
    expect(lines('')).toStrictEqual([]);
  });
});

describe('saveDebrief', () => {
  it('creates a debrief with defaults', () => {
    saveDebrief({ appId: 'a', company: 'Acme' });
    expect(debriefStore.get().list).toStrictEqual([
      {
        appId: 'a',
        company: 'Acme',
        at: '2026-12-18T10:00:00.000Z',
        how: 'unsure',
        asked: '',
        stuck: '',
        next: '',
      },
    ]);
  });

  it('merges into the existing one and moves it to the top', () => {
    saveDebrief({ appId: 'a', company: 'Acme', how: 'good', asked: 'SQL' });
    saveDebrief({ appId: 'b', company: 'Beta' });
    saveDebrief({ appId: 'a', company: 'Acme', stuck: 'SQL' });
    const list = debriefStore.get().list;
    expect(list.map((d) => d.appId)).toStrictEqual(['a', 'b']);
    expect(list[0]).toMatchObject({ how: 'good', asked: 'SQL', stuck: 'SQL' });
  });

  it('keeps the interview date when given', () => {
    saveDebrief({ appId: 'a', company: 'Acme', at: '2026-12-10T12:00:00.000Z' });
    expect(debriefStore.get().list[0].at).toBe('2026-12-10T12:00:00.000Z');
  });

  it('notifies subscribers', () => {
    const { result } = renderHook(() => useDebriefs());
    expect(result.current).toStrictEqual([]);
    act(() => saveDebrief({ appId: 'a', company: 'Acme', how: 'bad' }));
    expect(result.current[0].how).toBe('bad');
  });
});
