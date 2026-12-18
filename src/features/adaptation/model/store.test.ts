import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  adaptationStore,
  countUse,
  dropSession,
  getSession,
  preparingIds,
  saveSession,
  usedThisMonth,
  FREE_LIMIT,
} from './store';

const month = () => new Date().toISOString().slice(0, 7);

beforeEach(() => adaptationStore.set({ sessions: {}, used: 1, month: month() }));

describe('adaptation store', () => {
  it('gives an empty session for a new vacancy', () => {
    expect(getSession('v1', 'r1')).toStrictEqual({
      vacancyId: 'v1',
      resumeId: 'r1',
      lang: 'ru',
      answers: {},
      edits: [],
    });
    expect(preparingIds(adaptationStore.get())).toStrictEqual([]);
  });

  it('saves and drops sessions', () => {
    saveSession({ ...getSession('v1', 'r1'), answers: { SQL: { kind: 'no' } } });
    saveSession(getSession('v2', 'r1'));
    expect(getSession('v1', 'other').answers).toStrictEqual({ SQL: { kind: 'no' } });
    expect(preparingIds(adaptationStore.get())).toStrictEqual(['v1', 'v2']);
    dropSession('v1');
    expect(preparingIds(adaptationStore.get())).toStrictEqual(['v2']);
  });

  it('counts uses this month and starts over in a new month', () => {
    countUse();
    expect(usedThisMonth(adaptationStore.get())).toBe(2);
    adaptationStore.set((s) => ({ ...s, month: '2020-01', used: 3 }));
    expect(usedThisMonth(adaptationStore.get())).toBe(0);
    countUse();
    expect(adaptationStore.get()).toMatchObject({ month: month(), used: 1 });
    expect(FREE_LIMIT).toBe(3);
  });

  it('starts at one used adaptation for this month on a fresh install', async () => {
    vi.resetModules();
    const fresh = await import('./store');
    expect(fresh.adaptationStore.get()).toStrictEqual({ sessions: {}, used: 1, month: month() });
  });
});
