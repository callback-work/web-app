import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { IDBFactory } from 'fake-indexeddb';
import { untyped } from '@/test/partial';

const load = async () => {
  vi.resetModules();
  const idb = await import('@/shared/lib/idb');
  const storage = await import('@/shared/lib/storage');
  const db = await import('./db');
  return { idb, storage, ...db };
};
const tick = async () =>
  new Promise((resolve) => {
    setTimeout(resolve, 30);
  });
const empty = () => ({ applications: [], vacancies: [], resumes: [] });
const others: BroadcastChannel[] = [];
const peer = () => {
  const c = new BroadcastChannel('callback');
  others.push(c);
  return c;
};
const app = (id: string, extra: Record<string, unknown> = {}) =>
  untyped({ id, company: id, ...extra });

beforeEach(() => {
  indexedDB = new IDBFactory();
});
afterEach(() => {
  for (const c of others.splice(0)) {
    c.close();
  }
});

describe('migrateDb', () => {
  it('fills missing lists and bumps the version, keeping a snapshot of the old one', async () => {
    const m = await load();
    const saved = { version: 1, applications: [app('a')], extra: 1 };
    const d = m.migrateDb(saved);
    expect(d).toMatchObject({
      version: 3,
      applications: [{ id: 'a' }],
      vacancies: [],
      resumes: [],
      extra: 1,
    });
    expect(m.storage.readStored('db.v1', null)).toMatchObject({ version: 1 });
  });

  it('treats a missing version as 0 and replaces non-arrays', async () => {
    const m = await load();
    const d = m.migrateDb(untyped({ applications: 'nope' }));
    expect(d.applications).toStrictEqual([]);
    expect(d.version).toBe(3);
    expect(m.storage.storedKeys()).toContain('db.v0');
  });

  it('keeps a newer version untouched', async () => {
    const m = await load();
    expect(m.migrateDb(untyped({ version: 5 })).version).toBe(5);
    expect(m.storage.storedKeys()).toStrictEqual([]);
  });
});

describe('fillDb and persist', () => {
  it('fills the shared db object from loaded rows', async () => {
    const m = await load();
    m.fillDb({ ...empty(), applications: [{ id: 'a' }] });
    expect(m.db.applications).toStrictEqual([{ id: 'a' }]);
    expect(m.db.version).toBe(3);
  });

  it('writes only changed rows and deletions', async () => {
    const m = await load();
    await m.idb.loadSpace('own');
    await m.idb.writeIdb({
      rows: {
        applications: {
          put: [
            { id: 'a', n: 1 },
            { id: 'b', n: 1 },
          ],
          del: [],
        },
      },
    });
    m.fillDb((await m.idb.readRows())!);
    m.db.applications = m.db.applications
      .filter((x) => x.id !== 'b')
      .map((x) => untyped({ ...x, n: 2 }));
    m.db.vacancies.push(untyped({ id: 'v' }));
    m.persist();
    m.persist();
    await tick();
    await expect(m.idb.readRows()).resolves.toStrictEqual({
      applications: [{ id: 'a', n: 2 }],
      vacancies: [{ id: 'v' }],
      resumes: [],
    });
    expect(m.storage.readStored('dbVersion', 0)).toBe(3);
    const write = vi.spyOn(m.idb, 'writeIdb');
    m.persist();
    await tick();
    expect(write).not.toHaveBeenCalled();
  });

  it('replaceDb swaps contents and persists', async () => {
    const m = await load();
    await m.idb.loadSpace('own');
    m.fillDb(empty());
    m.replaceDb({ version: 3, ...empty(), resumes: [untyped({ id: 'r' })] });
    await tick();
    expect((await m.idb.readRows())!.resumes).toStrictEqual([{ id: 'r' }]);
  });

  it('records the new version after a migration even when rows did not change', async () => {
    const m = await load();
    await m.idb.loadSpace('own');
    m.storage.fillStored(new Map([['dbVersion', 2]]));
    m.fillDb({ ...empty(), applications: [{ id: 'a' }] });
    await tick();
    expect(m.storage.readStored('dbVersion', 0)).toBe(3);
    expect(m.storage.storedKeys()).toContain('db.v2');
  });

  it('tells other tabs that rows changed', async () => {
    const m = await load();
    await m.idb.loadSpace('own');
    m.fillDb(empty());
    const got = vi.fn<(v: unknown) => void>();
    peer().addEventListener('message', (e) => got(e.data));
    m.db.applications.push(app('x'));
    m.persist();
    await tick();
    expect(got).toHaveBeenCalledWith({ type: 'rows', space: 'own' });
  });
});

describe('onDbChange', () => {
  it('reloads rows when another tab of the same space writes', async () => {
    const m = await load();
    await m.idb.loadSpace('own');
    m.fillDb(empty());
    const cb = vi.fn<() => void>();
    const off = m.onDbChange(cb);
    await m.idb.writeIdb({ rows: { applications: { put: [{ id: 'remote' }], del: [] } } });
    const p = peer();
    p.postMessage({ type: 'rows', space: 'sample' });
    p.postMessage({ type: 'kv', space: 'own', key: 'x' });
    await tick();
    expect(cb).not.toHaveBeenCalled();
    p.postMessage({ type: 'rows', space: 'own' });
    await tick();
    expect(cb).toHaveBeenCalledOnce();
    expect(m.db.applications).toStrictEqual([{ id: 'remote' }]);
    off();
    p.postMessage({ type: 'rows', space: 'own' });
    await tick();
    expect(cb).toHaveBeenCalledOnce();
  });

  it('does not echo remote rows back to IndexedDB', async () => {
    const m = await load();
    await m.idb.loadSpace('own');
    m.fillDb(empty());
    await m.idb.writeIdb({ rows: { resumes: { put: [{ id: 'r' }], del: [] } } });
    peer().postMessage({ type: 'rows', space: 'own' });
    await tick();
    const write = vi.spyOn(m.idb, 'writeIdb');
    m.persist();
    await tick();
    expect(write).not.toHaveBeenCalled();
  });
});

describe('helpers', () => {
  it('uid adds a prefix and random part', async () => {
    const m = await load();
    const a = m.uid('app');
    expect(a).toMatch(/^app-[0-9a-f]{8}$/);
    expect(m.uid('app')).not.toBe(a);
  });

  it('nowIso returns an ISO timestamp', async () => {
    const m = await load();
    expect(m.nowIso()).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
    expect(m.addDays(1, new Date('2026-01-01T00:00:00Z')).toISOString()).toBe(
      '2026-01-02T00:00:00.000Z',
    );
  });
});
