import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { useDebounced } from './debounce';

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe('useDebounced', () => {
  it('runs once with the last argument after the delay', () => {
    const run = vi.fn<(v: number) => void>();
    const { result } = renderHook(() => useDebounced(run, 300));
    act(() => {
      result.current(1);
      result.current(2);
    });
    vi.advanceTimersByTime(299);
    expect(run).not.toHaveBeenCalled();
    act(() => {
      result.current(3);
    });
    vi.advanceTimersByTime(299);
    expect(run).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(run).toHaveBeenCalledExactlyOnceWith(3);
  });

  it('defaults to 500 ms', () => {
    const run = vi.fn<(v: string) => void>();
    const { result } = renderHook(() => useDebounced(run));
    result.current('a');
    vi.advanceTimersByTime(499);
    expect(run).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(run).toHaveBeenCalledWith('a');
  });

  it('flushes the pending call on unmount', () => {
    const run = vi.fn<(v: string) => void>();
    const { result, unmount } = renderHook(() => useDebounced(run, 1000));
    result.current('x');
    unmount();
    expect(run).toHaveBeenCalledExactlyOnceWith('x');
    vi.advanceTimersByTime(2000);
    expect(run).toHaveBeenCalledExactlyOnceWith('x');
  });

  it('does nothing on unmount without a pending call', () => {
    const run = vi.fn<(v: string) => void>();
    const { unmount } = renderHook(() => useDebounced(run, 100));
    unmount();
    expect(run).not.toHaveBeenCalled();
  });

  it('uses the latest callback and keeps a stable function', () => {
    const first = vi.fn<(v: number) => void>();
    const second = vi.fn<(v: number) => void>();
    const { result, rerender } = renderHook(({ fn }) => useDebounced(fn, 100), {
      initialProps: { fn: first },
    });
    const call = result.current;
    call(1);
    rerender({ fn: second });
    expect(result.current).toBe(call);
    vi.advanceTimersByTime(100);
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledWith(1);
  });
});
