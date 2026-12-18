import { beforeEach, describe, expect, it, vi } from 'vitest';
import { setDemo, DEMO_DEFAULTS } from '@/shared/lib/demo';
import { ApiError, mutate, query, wait } from './client';

beforeEach(() => {
  setDemo(DEMO_DEFAULTS);
});

describe('ApiError', () => {
  it('carries a code and defaults message to it', () => {
    const e = new ApiError('limit');
    expect(e).toBeInstanceOf(Error);
    expect(e.code).toBe('limit');
    expect(e.message).toBe('limit');
    expect(new ApiError('network', 'down').message).toBe('down');
  });
});

describe('query', () => {
  it('returns a deep copy of the loaded data', async () => {
    const src = { list: [{ id: 1 }] };
    const got = await query(() => src);
    expect(got).toStrictEqual(src);
    got.list.push({ id: 2 });
    expect(src.list).toHaveLength(1);
  });

  it('throws a server error on the error screen', async () => {
    setDemo({ screen: 'error' });
    await expect(query(() => 1)).rejects.toMatchObject({ code: 'server' });
  });

  it('returns the empty variant on the empty screen', async () => {
    setDemo({ screen: 'empty' });
    await expect(query(() => [1, 2], { empty: () => [] })).resolves.toStrictEqual([]);
    await expect(query(() => [1, 2])).resolves.toStrictEqual([1, 2]);
  });

  it('never settles on the loading screen', async () => {
    setDemo({ screen: 'loading' });
    const load = vi.fn<() => number>(() => 1);
    const settled = vi.fn<(v: unknown) => void>();
    const track = async () => {
      try {
        settled(await query(load));
      } catch (error) {
        settled(error);
      }
    };
    void track();
    await new Promise((resolve) => {
      setTimeout(resolve, 20);
    });
    expect(settled).not.toHaveBeenCalled();
    expect(load).not.toHaveBeenCalled();
  });

  it('ignores the offline screen', async () => {
    setDemo({ screen: 'offline' });
    await expect(query(() => 'ok')).resolves.toBe('ok');
  });
});

describe('mutate', () => {
  it('runs and returns a copy', async () => {
    const src = { a: [1] };
    const got = await mutate(() => src);
    got.a.push(2);
    expect(src.a).toStrictEqual([1]);
  });

  it('fails offline unless allowed', async () => {
    setDemo({ screen: 'offline' });
    const run = vi.fn<() => number>(() => 1);
    await expect(mutate(run)).rejects.toMatchObject({ code: 'network' });
    expect(run).not.toHaveBeenCalled();
    await expect(mutate(run, { offlineOk: true })).resolves.toBe(1);
  });

  it('fails on the error screen even when offline is allowed', async () => {
    setDemo({ screen: 'error' });
    await expect(mutate(() => 1, { offlineOk: true })).rejects.toBeInstanceOf(ApiError);
  });

  it('passes through errors thrown by the action', async () => {
    await expect(
      mutate(() => {
        throw new Error('boom');
      }),
    ).rejects.toThrow('boom');
  });
});

describe('wait', () => {
  it('resolves after the given time', async () => {
    vi.useFakeTimers();
    const done = vi.fn<(v: unknown) => void>();
    const waited = async () => {
      done(await wait(100));
    };
    void waited();
    await vi.advanceTimersByTimeAsync(99);
    expect(done).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(done).toHaveBeenCalledWith(undefined);
    vi.useRealTimers();
  });
});
