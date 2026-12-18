import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { ReactNode } from 'react';
import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { db } from '@/shared/api/db';
import type { Application } from '@/shared/model/types';
import { finishStore, remindDue, useCloseSearch, useFinished, useReopenSearch } from './finish';

const NOW = new Date('2026-12-18T10:00:00.000Z');
const app = (id: string, archived = false): Application => ({
  id,
  company: id,
  title: 't',
  city: '',
  source: 'hh',
  status: 'sent',
  archived,
  history: [],
});

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>
);

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(NOW);
  finishStore.set({});
  db.applications = [app('a'), app('b'), app('old', true)];
});

afterEach(() => {
  vi.useRealTimers();
});

describe('remindDue', () => {
  it('is due once the reminder time has passed', () => {
    const d = { at: '', archived: [], remindAt: NOW.toISOString() };
    expect(remindDue(undefined)).toBe(false);
    expect(remindDue(d, NOW.getTime() - 1)).toBe(false);
    expect(remindDue(d, NOW.getTime())).toBe(true);
    expect(remindDue(d)).toBe(true);
  });
});

describe('close and reopen search', () => {
  it('archives open applications and remembers them for half a year', async () => {
    const { result } = renderHook(() => ({ close: useCloseSearch(), done: useFinished() }), {
      wrapper,
    });
    act(() => result.current.close.mutate({ note: 'Завершён', company: 'Acme' }));
    await waitFor(() => expect(result.current.done).toBeDefined());
    expect(result.current.done).toStrictEqual({
      at: NOW.toISOString(),
      company: 'Acme',
      archived: ['a', 'b'],
      remindAt: new Date(NOW.getTime() + 182 * 86_400_000).toISOString(),
    });
    expect(db.applications.every((a) => a.archived)).toBe(true);
    expect(db.applications.find((a) => a.id === 'a')!.archiveNote).toBe('Завершён');
  });

  it('reopens and restores the archived ones', async () => {
    finishStore.set({ done: { at: '', archived: ['a'], remindAt: '' } });
    db.applications = [app('a', true), app('old', true)];
    const { result } = renderHook(() => ({ reopen: useReopenSearch(), done: useFinished() }), {
      wrapper,
    });
    act(() => result.current.reopen.mutate({ restore: true }));
    await waitFor(() => expect(result.current.done).toBeUndefined());
    expect(db.applications.map((a) => a.archived)).toStrictEqual([false, true]);
  });

  it('reopens without restoring', async () => {
    finishStore.set({ done: { at: '', archived: ['a'], remindAt: '' } });
    db.applications = [app('a', true)];
    const { result } = renderHook(() => ({ reopen: useReopenSearch(), done: useFinished() }), {
      wrapper,
    });
    act(() => result.current.reopen.mutate({ restore: false }));
    await waitFor(() => expect(result.current.done).toBeUndefined());
    expect(db.applications[0].archived).toBe(true);
  });
});
