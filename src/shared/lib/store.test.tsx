import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import { IDBFactory } from 'fake-indexeddb';

const load = async () => {
  vi.resetModules();
  const storage = await import('./storage');
  const store = await import('./store');
  return { ...storage, ...store };
};
const tick = async () =>
  new Promise((resolve) => {
    setTimeout(resolve, 20);
  });
const others: BroadcastChannel[] = [];

beforeEach(() => {
  indexedDB = new IDBFactory();
});
afterEach(() => {
  for (const c of others.splice(0)) {
    c.close();
  }
});

describe('createStore', () => {
  it('works in memory without a key', async () => {
    const m = await load();
    const s = m.createStore({ n: 1 });
    const l = vi.fn<() => void>();
    const off = s.subscribe(l);
    s.set({ n: 2 });
    s.set((p) => ({ n: p.n + 1 }));
    expect(s.get()).toStrictEqual({ n: 3 });
    expect(l).toHaveBeenCalledTimes(2);
    off();
    s.set({ n: 4 });
    expect(l).toHaveBeenCalledTimes(2);
    expect(m.storedKeys()).toStrictEqual([]);
  });

  it('merges saved state over the initial value', async () => {
    const m = await load();
    m.fillStored(new Map([['prefs', { b: 5 }]]));
    const s = m.createStore({ a: 1, b: 2 }, 'prefs');
    expect(s.get()).toStrictEqual({ a: 1, b: 5 });
  });

  it('persists every set', async () => {
    const m = await load();
    const s = m.createStore({ a: 1 }, 'prefs');
    s.set({ a: 9 });
    expect(m.readStored('prefs', null)).toStrictEqual({ a: 9 });
  });

  it('picks up changes made in another tab', async () => {
    const m = await load();
    const s = m.createStore({ a: 1, b: 1 }, 'prefs');
    const l = vi.fn<() => void>();
    s.subscribe(l);
    const p = new BroadcastChannel('callback');
    others.push(p);
    p.postMessage({ type: 'kv', space: 'own', key: 'prefs', value: { b: 7 } });
    await tick();
    expect(s.get()).toStrictEqual({ a: 1, b: 7 });
    expect(l).toHaveBeenCalledOnce();
    p.postMessage({ type: 'kv', space: 'own', key: 'prefs', value: undefined });
    await tick();
    expect(s.get()).toStrictEqual({ a: 1, b: 1 });
  });
});

describe('useStore', () => {
  it('rerenders with the selected slice', async () => {
    const m = await load();
    const s = m.createStore({ n: 1, other: 'x' });
    const renders = vi.fn<() => void>();
    function View() {
      const n = m.useStore(s, (x) => x.n);
      renders();
      return <span>n={n}</span>;
    }
    render(<View />);
    expect(screen.getByText('n=1')).toBeInTheDocument();
    act(() => s.set((p) => ({ ...p, n: 2 })));
    expect(screen.getByText('n=2')).toBeInTheDocument();
    const before = renders.mock.calls.length;
    act(() => s.set((p) => ({ ...p, other: 'y' })));
    expect(renders).toHaveBeenCalledTimes(before);
  });

  it('returns the whole state by default', async () => {
    const m = await load();
    const s = m.createStore({ n: 1 });
    function View() {
      const v = m.useStore(s);
      return <span>{JSON.stringify(v)}</span>;
    }
    render(<View />);
    expect(screen.getByText('{"n":1}')).toBeInTheDocument();
  });
});
