import { beforeEach, describe, expect, it, vi } from 'vitest';
import { IDBFactory } from 'fake-indexeddb';
import { partial } from '@/test/partial';

const fresh = async () => {
  vi.resetModules();
  return import('./idb');
};
const dbNames = async () => {
  const list = await indexedDB.databases();
  return list.map((d) => d.name).toSorted((a, b) => String(a).localeCompare(String(b)));
};

beforeEach(() => {
  indexedDB = new IDBFactory();
});

describe('space', () => {
  it('defaults to own and persists sample in localStorage', async () => {
    const m = await fresh();
    expect(m.currentSpace()).toBe('own');
    m.setSpace('sample');
    expect(localStorage.getItem('callback:space')).toBe('sample');
    expect(m.currentSpace()).toBe('sample');
    m.setSpace('own');
    expect(localStorage.getItem('callback:space')).toBeNull();
    expect(m.currentSpace()).toBe('own');
  });

  it('treats unknown values as own', async () => {
    localStorage.setItem('callback:space', 'weird');
    const m = await fresh();
    expect(m.currentSpace()).toBe('own');
  });
});

describe('loadSpace', () => {
  it('creates an empty fresh database named by space', async () => {
    const m = await fresh();
    const own = await m.loadSpace('own');
    expect(own.fresh).toBe(true);
    expect(own.kv.size).toBe(0);
    expect(own.rows).toStrictEqual({ applications: [], vacancies: [], resumes: [] });
    await m.loadSpace('sample');
    await expect(dbNames()).resolves.toStrictEqual(['callback', 'callback-sample']);
  });

  it('reads back what writeIdb stored', async () => {
    const m = await fresh();
    await m.loadSpace('own');
    await m.writeIdb({
      kv: [
        ['a', { x: 1 }],
        ['b', 2],
      ],
      rows: { applications: { put: [{ id: 'a1', company: 'X' }], del: [] } },
    });
    const again = await m.loadSpace('own');
    expect(again.fresh).toBe(false);
    expect(Object.fromEntries(again.kv)).toStrictEqual({ a: { x: 1 }, b: 2 });
    expect(again.rows.applications).toStrictEqual([{ id: 'a1', company: 'X' }]);
  });

  it('keeps own and sample data apart', async () => {
    const m = await fresh();
    await m.loadSpace('sample');
    await m.writeIdb({ kv: [['k', 'sample']] });
    const own = await m.loadSpace('own');
    expect(own.fresh).toBe(true);
    const sample = await m.loadSpace('sample');
    expect(sample.kv.get('k')).toBe('sample');
  });

  it('returns empty data when the database cannot open', async () => {
    const m = await fresh();
    vi.spyOn(indexedDB, 'open').mockImplementation(() => {
      const r = partial<IDBOpenDBRequest>({});
      queueMicrotask(() => (r.onerror as () => void)?.());
      return r;
    });
    const l = await m.loadSpace('own');
    expect(l.fresh).toBe(true);
    await expect(m.writeIdb({ kv: [['a', 1]] })).resolves.toBeUndefined();
    await expect(m.readRows()).resolves.toBeNull();
    await expect(m.wipeIdb()).resolves.toBeUndefined();
  });
});

describe('writeIdb', () => {
  it('is a no-op before any space is loaded', async () => {
    const m = await fresh();
    await expect(m.writeIdb({ kv: [['a', 1]] })).resolves.toBeUndefined();
    await expect(m.readRows()).resolves.toBeNull();
  });

  it('deletes kv keys written as undefined and rows listed in del', async () => {
    const m = await fresh();
    await m.loadSpace('own');
    await m.writeIdb({
      kv: [
        ['a', 1],
        ['b', 2],
      ],
      rows: { vacancies: { put: [{ id: 'v1' }, { id: 'v2' }], del: [] } },
    });
    await m.writeIdb({ kv: [['a', undefined]], rows: { vacancies: { put: [], del: ['v1'] } } });
    const l = await m.loadSpace('own');
    expect([...l.kv.keys()]).toStrictEqual(['b']);
    expect(l.rows.vacancies).toStrictEqual([{ id: 'v2' }]);
  });

  it('does nothing for empty ops', async () => {
    const m = await fresh();
    await m.loadSpace('own');
    await expect(m.writeIdb({})).resolves.toBeUndefined();
    await expect(m.writeIdb({ kv: [] })).resolves.toBeUndefined();
  });
});

describe('readRows and wipeIdb', () => {
  it('reads rows of all stores and wipes everything', async () => {
    const m = await fresh();
    await m.loadSpace('own');
    await m.writeIdb({
      kv: [['x', 1]],
      rows: {
        applications: { put: [{ id: 'a' }], del: [] },
        resumes: { put: [{ id: 'r' }], del: [] },
      },
    });
    await expect(m.readRows()).resolves.toStrictEqual({
      applications: [{ id: 'a' }],
      vacancies: [],
      resumes: [{ id: 'r' }],
    });
    await m.wipeIdb();
    const l = await m.loadSpace('own');
    expect(l.fresh).toBe(true);
  });
});

describe('dropSample', () => {
  it('deletes only the sample database', async () => {
    await new Promise<void>((resolve) => {
      const r = indexedDB.open('callback-sample', 1);
      r.onsuccess = () => {
        r.result.close();
        resolve();
      };
    });
    const m = await fresh();
    await m.loadSpace('own');
    await m.dropSample();
    await expect(dbNames()).resolves.toStrictEqual(['callback']);
  });

  it('resolves when there is nothing to drop', async () => {
    const m = await fresh();
    await expect(m.dropSample()).resolves.toBeUndefined();
  });
});

describe('channel', () => {
  it('exposes a broadcast channel', async () => {
    const m = await fresh();
    expect(m.channel).toBeInstanceOf(BroadcastChannel);
    expect(m.ROW_STORES).toStrictEqual(['applications', 'vacancies', 'resumes']);
  });
});
