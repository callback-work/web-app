import { describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { useMedia, useOnline, usePhone, useReducedMotion } from './media';

function fakeMatchMedia(initial: Record<string, boolean>) {
  const state: Record<string, boolean | undefined> = { ...initial };
  const subs = new Map<string, Set<() => void>>();
  const mql = (query: string) => ({
    get matches() {
      return state[query] === true;
    },
    media: query,
    addEventListener: (_: string, cb: () => void) => {
      if (!subs.has(query)) {
        subs.set(query, new Set());
      }
      subs.get(query)!.add(cb);
    },
    removeEventListener: (_: string, cb: () => void) => subs.get(query)?.delete(cb),
  });
  const mm = vi.fn<typeof mql>(mql);
  vi.stubGlobal('matchMedia', mm);
  return {
    set: (q: string, v: boolean) => {
      state[q] = v;
      for (const cb of subs.get(q) ?? []) {
        cb();
      }
    },
    subs,
    mm,
  };
}

describe('useMedia', () => {
  it('reads the query and follows changes', () => {
    const m = fakeMatchMedia({ '(min-width: 1px)': true });
    const { result, unmount } = renderHook(() => useMedia('(min-width: 1px)'));
    expect(result.current).toBe(true);
    act(() => m.set('(min-width: 1px)', false));
    expect(result.current).toBe(false);
    expect(m.subs.get('(min-width: 1px)')!.size).toBe(1);
    unmount();
    expect(m.subs.get('(min-width: 1px)')!.size).toBe(0);
  });

  it('usePhone and useReducedMotion use their queries', () => {
    fakeMatchMedia({ '(max-width: 719px)': true });
    expect(renderHook(() => usePhone()).result.current).toBe(true);
    expect(renderHook(() => useReducedMotion()).result.current).toBe(false);
  });
});

describe('useOnline', () => {
  it('follows online and offline events', () => {
    let online = true;
    vi.spyOn(navigator, 'onLine', 'get').mockImplementation(() => online);
    const { result } = renderHook(() => useOnline());
    expect(result.current).toBe(true);
    online = false;
    act(() => {
      window.dispatchEvent(new Event('offline'));
    });
    expect(result.current).toBe(false);
    online = true;
    act(() => {
      window.dispatchEvent(new Event('online'));
    });
    expect(result.current).toBe(true);
  });
});
