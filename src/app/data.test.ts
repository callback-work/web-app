import { beforeEach, describe, expect, it, vi } from 'vitest';
import { IDBFactory } from 'fake-indexeddb';

const dbNames = async () => {
  const list = await indexedDB.databases();
  return list.map((d) => d.name).toSorted((a, b) => String(a).localeCompare(String(b)));
};

async function fresh() {
  vi.resetModules();
  const data = await import('./data');
  await data.openData();
  const db = await import('@/shared/api/db');
  const storage = await import('@/shared/lib/storage');
  return { db: db.db, storage };
}

async function readIdb(name: string, store: string) {
  const conn = await new Promise<IDBDatabase>((resolve, reject) => {
    const r = indexedDB.open(name);
    r.onsuccess = () => resolve(r.result);
    r.addEventListener('error', () => reject(r.error ?? new Error(`Cannot open ${name}`)));
  });
  const rows = await new Promise<unknown[]>((resolve) => {
    const r = conn.transaction(store).objectStore(store).getAll();
    r.onsuccess = () => resolve(r.result);
  });
  const keys = await new Promise<IDBValidKey[]>((resolve) => {
    const r = conn.transaction(store).objectStore(store).getAllKeys();
    r.onsuccess = () => resolve(r.result);
  });
  conn.close();
  return { rows, keys };
}

describe('openData', () => {
  beforeEach(() => {
    globalThis.indexedDB = new IDBFactory();
    window.localStorage.clear();
  });

  it('opens an empty own space with no rows', async () => {
    const { db, storage } = await fresh();
    expect(db.applications).toStrictEqual([]);
    expect(db.vacancies).toStrictEqual([]);
    expect(db.resumes).toStrictEqual([]);
    expect(storage.storedKeys()).toStrictEqual([]);
    await expect(dbNames()).resolves.toStrictEqual(['callback']);
  });

  it('seeds the sample space into its own database', async () => {
    window.localStorage.setItem('callback:space', 'sample');
    const { db, storage } = await fresh();
    expect(db.applications.length).toBeGreaterThan(5);
    expect(db.applications.some((a) => a.id === 'fintech')).toBe(true);
    expect(db.resumes.find((r) => r.main)?.id).toBe('r-main');
    expect(db.vacancies.every((v) => v.scoredWith?.startsWith('r-main@'))).toBe(true);
    expect(storage.readStored<{ status: string }>('mail', { status: 'none' }).status).toBe(
      'connected',
    );
    await expect(dbNames()).resolves.toStrictEqual(['callback-sample']);
    const saved = await readIdb('callback-sample', 'applications');
    expect(saved.rows).toHaveLength(db.applications.length);
    const kv = await readIdb('callback-sample', 'kv');
    expect(kv.keys).toStrictEqual(expect.arrayContaining(['profile', 'mail', 'outbox']));
  });

  it('makes seeded settings visible to stores loaded while seeding', async () => {
    window.localStorage.setItem('callback:space', 'sample');
    vi.resetModules();
    const { openData } = await import('./data');
    await openData();
    const { outbox } = await import('@/features/privacy/model/outbox');
    expect(outbox.get().list.length).toBeGreaterThan(0);
  });

  it('does not reseed a sample space that already has data', async () => {
    window.localStorage.setItem('callback:space', 'sample');
    const first = await fresh();
    first.db.applications.splice(0, first.db.applications.length - 1);
    const { persist } = await import('@/shared/api/db');
    persist();
    await new Promise((resolve) => {
      setTimeout(resolve, 20);
    });
    const second = await fresh();
    expect(second.db.applications).toHaveLength(1);
  });

  it('drops the sample database when opening the own space', async () => {
    window.localStorage.setItem('callback:space', 'sample');
    await fresh();
    await expect(dbNames()).resolves.toContain('callback-sample');
    window.localStorage.removeItem('callback:space');
    await fresh();
    await expect(dbNames()).resolves.toStrictEqual(['callback']);
  });

  it('keeps own data apart from the sample space', async () => {
    const own = await fresh();
    own.db.applications.push({
      id: 'mine',
      company: 'Моя компания',
      title: 'Аналитик',
      status: 'sent',
      city: '',
      source: 'manual',
      archived: false,
      history: [],
    });
    const { persist } = await import('@/shared/api/db');
    persist();
    await new Promise((resolve) => {
      setTimeout(resolve, 20);
    });
    window.localStorage.setItem('callback:space', 'sample');
    const sample = await fresh();
    expect(sample.db.applications.some((a) => a.id === 'mine')).toBe(false);
    window.localStorage.removeItem('callback:space');
    const back = await fresh();
    expect(back.db.applications.map((a) => a.id)).toStrictEqual(['mine']);
  });

  it('migrates legacy localStorage data into IndexedDB', async () => {
    const app = {
      id: 'legacy-1',
      company: 'Старая',
      title: 'Стажёр',
      status: 'sent',
      city: '',
      source: 'manual',
      archived: false,
      history: [],
    };
    window.localStorage.setItem(
      'callback:db',
      JSON.stringify({ version: 3, applications: [app], vacancies: 'oops', resumes: [] }),
    );
    window.localStorage.setItem(
      'callback:targets',
      JSON.stringify({ list: [{ id: 't1', company: 'Яндекс' }] }),
    );
    window.localStorage.setItem('callback:theme', JSON.stringify('dark'));
    window.localStorage.setItem('callback:db.v1', JSON.stringify({ old: true }));
    window.localStorage.setItem('callback:broken', '{nope');
    const { db, storage } = await fresh();
    expect(db.applications).toStrictEqual([app]);
    expect(db.vacancies).toStrictEqual([]);
    expect(storage.readStored('targets', null)).toStrictEqual({
      list: [{ id: 't1', company: 'Яндекс' }],
    });
    expect(storage.readStored('dbVersion', 0)).toBe(3);
    expect(storage.storedKeys()).not.toContain('theme');
    expect(storage.storedKeys()).not.toContain('db.v1');
    expect(storage.storedKeys()).not.toContain('broken');
    const kv = await readIdb('callback', 'kv');
    expect(kv.keys).toStrictEqual(expect.arrayContaining(['targets', 'dbVersion']));
    const apps = await readIdb('callback', 'applications');
    expect(apps.rows).toStrictEqual([app]);
  });

  it('ignores legacy data once the own database has content', async () => {
    const own = await fresh();
    const storage = own.storage;
    storage.writeStored('targets', { list: [] });
    await new Promise((resolve) => {
      setTimeout(resolve, 20);
    });
    window.localStorage.setItem('callback:targets', JSON.stringify({ list: [{ id: 'old' }] }));
    const again = await fresh();
    expect(again.storage.readStored('targets', null)).toStrictEqual({ list: [] });
  });

  it('falls back to an empty space when IndexedDB cannot open', async () => {
    vi.spyOn(globalThis.indexedDB, 'open').mockImplementation(() => {
      throw new Error('blocked');
    });
    vi.resetModules();
    const { openData } = await import('./data');
    await expect(openData()).resolves.toBeUndefined();
    const { db } = await import('@/shared/api/db');
    expect(db.applications).toStrictEqual([]);
  });
});
