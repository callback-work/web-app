import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { IDBFactory } from 'fake-indexeddb';

const load = async () => {
  vi.resetModules();
  const idb = await import('./idb');
  const storage = await import('./storage');
  return { idb, ...storage };
};
const tick = async () =>
  new Promise((resolve) => {
    setTimeout(resolve, 20);
  });
const others: BroadcastChannel[] = [];
const peer = () => {
  const c = new BroadcastChannel('callback');
  others.push(c);
  return c;
};

beforeEach(() => {
  indexedDB = new IDBFactory();
});
afterEach(() => {
  for (const c of others.splice(0)) {
    c.close();
  }
});

describe('device keys', () => {
  it('live in localStorage under the callback prefix', async () => {
    const s = await load();
    s.writeStored('theme', 'dark');
    expect(localStorage.getItem('callback:theme')).toBe('"dark"');
    expect(s.readStored('theme', 'light')).toBe('dark');
    expect(s.storedKeys()).not.toContain('theme');
  });

  it('fall back on missing or broken json', async () => {
    const s = await load();
    expect(s.readStored('locale', 'ru')).toBe('ru');
    localStorage.setItem('callback:locale', '{oops');
    expect(s.readStored('locale', 'ru')).toBe('ru');
  });

  it('notify on storage events for the key or a full clear', async () => {
    const s = await load();
    const cb = vi.fn<(v: unknown) => void>();
    s.onStoredChange('sidebarOpen', cb);
    window.dispatchEvent(
      new StorageEvent('storage', { key: 'callback:sidebarOpen', newValue: 'false' }),
    );
    window.dispatchEvent(
      new StorageEvent('storage', { key: 'callback:theme', newValue: '"dark"' }),
    );
    window.dispatchEvent(new StorageEvent('storage', { key: null, newValue: null }));
    window.dispatchEvent(
      new StorageEvent('storage', { key: 'callback:sidebarOpen', newValue: '{bad' }),
    );
    expect(cb.mock.calls).toStrictEqual([[false], [undefined]]);
  });
});

describe('kv keys', () => {
  it('read from the cache filled at start and return clones', async () => {
    const s = await load();
    s.fillStored(new Map<string, unknown>([['profile', { roles: ['a'] }]]));
    const a = s.readStored<{ roles: string[] }>('profile', { roles: [] });
    a.roles.push('b');
    expect(s.readStored('profile', { roles: [] })).toStrictEqual({ roles: ['a'] });
    expect(s.readStored('missing', 7)).toBe(7);
    expect(s.storedKeys()).toStrictEqual(['profile']);
  });

  it('write a clone to cache and IndexedDB, not to localStorage', async () => {
    const s = await load();
    await s.idb.loadSpace('own');
    const value = { list: [1] };
    s.writeStored('targets', value);
    value.list.push(2);
    expect(s.readStored('targets', null)).toStrictEqual({ list: [1] });
    expect(localStorage.getItem('callback:targets')).toBeNull();
    await tick();
    const own = await s.idb.loadSpace('own');
    expect(own.kv.get('targets')).toStrictEqual({ list: [1] });
  });

  it('delete the key when written as undefined', async () => {
    const s = await load();
    await s.idb.loadSpace('own');
    s.writeStored('x', 1);
    s.writeStored('x', undefined);
    expect(s.storedKeys()).toStrictEqual([]);
    await tick();
    const own = await s.idb.loadSpace('own');
    expect(own.kv.has('x')).toBe(false);
  });

  it('broadcast writes to other tabs', async () => {
    const s = await load();
    const p = peer();
    const got = vi.fn<(v: unknown) => void>();
    p.addEventListener('message', (e) => got(e.data));
    s.writeStored('memory', { own: [] });
    await tick();
    expect(got).toHaveBeenCalledWith({
      type: 'kv',
      space: 'own',
      key: 'memory',
      value: { own: [] },
    });
  });

  it('apply changes from other tabs of the same space only', async () => {
    const s = await load();
    const cb = vi.fn<(v: unknown) => void>();
    s.onStoredChange('targets', cb);
    const p = peer();
    p.postMessage({ type: 'kv', space: 'sample', key: 'targets', value: 1 });
    p.postMessage({ type: 'kv', space: 'own', key: 'other', value: 2 });
    p.postMessage({ type: 'rows', space: 'own' });
    p.postMessage({ type: 'kv', space: 'own', key: 'targets', value: { list: ['a'] } });
    await tick();
    expect(cb.mock.calls).toStrictEqual([[{ list: ['a'] }]]);
    expect(s.readStored('targets', null)).toStrictEqual({ list: ['a'] });
    p.postMessage({ type: 'kv', space: 'own', key: 'targets', value: undefined });
    await tick();
    expect(cb).toHaveBeenLastCalledWith(undefined);
    expect(s.readStored('targets', 'none')).toBe('none');
  });

  it('use the space chosen at import time', async () => {
    localStorage.setItem('callback:space', 'sample');
    const s = await load();
    const p = peer();
    const got = vi.fn<(v: unknown) => void>();
    p.addEventListener('message', (e) => got(e.data.space));
    s.writeStored('k', 1);
    await tick();
    expect(got).toHaveBeenCalledWith('sample');
  });
});

describe('clearStored', () => {
  it('empties cache, IndexedDB and prefixed localStorage keys', async () => {
    const s = await load();
    await s.idb.loadSpace('own');
    s.writeStored('k', 1);
    s.writeStored('theme', 'dark');
    localStorage.setItem('other', 'keep');
    await tick();
    await s.clearStored();
    expect(s.storedKeys()).toStrictEqual([]);
    expect(localStorage.getItem('callback:theme')).toBeNull();
    expect(localStorage.getItem('other')).toBe('keep');
    const own = await s.idb.loadSpace('own');
    expect(own.fresh).toBe(true);
  });
});

describe('legacyStored', () => {
  it('returns null without legacy keys', async () => {
    const s = await load();
    localStorage.setItem('callback:theme', '"dark"');
    localStorage.setItem('callback:space', 'sample');
    expect(s.legacyStored()).toBeNull();
  });

  it('collects old kv keys and the db blob, skipping device keys, space, migrations and broken json', async () => {
    const s = await load();
    localStorage.setItem('callback:profile', '{"roles":["a"]}');
    localStorage.setItem('callback:db', '{"version":2,"applications":[]}');
    localStorage.setItem('callback:db.v1', '{}');
    localStorage.setItem('callback:locale', '"en"');
    localStorage.setItem('callback:broken', '{x');
    localStorage.setItem('unrelated', '1');
    expect(s.legacyStored()).toStrictEqual({
      kv: [['profile', { roles: ['a'] }]],
      db: { version: 2, applications: [] },
    });
  });

  it('returns only db when there are no kv keys', async () => {
    const s = await load();
    localStorage.setItem('callback:db', '{"resumes":[]}');
    expect(s.legacyStored()).toStrictEqual({ kv: [], db: { resumes: [] } });
  });
});
