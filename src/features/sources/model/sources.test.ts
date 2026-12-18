import { describe, it, expect, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { readStored } from '@/shared/lib/storage';
import {
  BOARDS,
  SETUP,
  boardOf,
  connect,
  disconnect,
  reconnect,
  useBoards,
  useBoardsWith,
  useSetup,
  useSourceOptions,
  useTurnedOn,
} from './sources';

describe('boards', () => {
  it('describes every board once with its setup', () => {
    expect(new Set(BOARDS.map((b) => b.id)).size).toBe(BOARDS.length);
    for (const b of BOARDS) {
      expect(SETUP[b.id]).toBeDefined();
    }
    expect(boardOf('hh')?.site).toBe('hh.ru');
    expect(boardOf('nope')).toBeUndefined();
  });
});

describe('sources store', () => {
  it('connects, disconnects and reconnects boards', () => {
    vi.useFakeTimers({ now: new Date('2026-12-18T10:00:00Z') });
    const { result } = renderHook(() => ({
      boards: useBoards(),
      on: useTurnedOn(),
      setup: useSetup('hh'),
      status: useBoardsWith('status').map((b) => b.id),
      options: useSourceOptions('telegram'),
    }));
    expect(result.current.boards).toEqual([]);
    expect(result.current.options).toEqual(['site', 'manual', 'telegram']);
    act(() => connect('hh', { imports: ['resume'], place: 'Москва' }));
    act(() => connect('superjob', { imports: [] }));
    act(() => connect('hh', { imports: ['applications'] }));
    expect(result.current.on).toEqual(['hh', 'superjob']);
    expect(result.current.setup).toEqual({
      imports: ['applications'],
      at: '2026-12-18T10:00:00.000Z',
    });
    expect(result.current.status).toEqual(['hh']);
    expect(result.current.options).toEqual(['hh', 'superjob', 'site', 'manual', 'telegram']);
    act(() => disconnect('hh'));
    expect(result.current.boards).toEqual(['superjob']);
    expect(result.current.setup).toBeDefined();
    act(() => reconnect('hh'));
    act(() => reconnect('hh'));
    expect(result.current.boards).toEqual(['superjob', 'hh']);
    expect(readStored<{ on: string[] }>('sources', { on: [] }).on).toEqual(['superjob', 'hh']);
    vi.useRealTimers();
  });

  it('ignores turned-on boards without setup', async () => {
    vi.resetModules();
    const storage = await import('@/shared/lib/storage');
    storage.fillStored(new Map([['sources', { on: ['linkedin'], setup: {} }]]));
    const m = await import('./sources');
    const { result } = renderHook(() => ({ on: m.useTurnedOn(), boards: m.useBoards() }));
    expect(result.current).toEqual({ on: ['linkedin'], boards: [] });
  });
});
