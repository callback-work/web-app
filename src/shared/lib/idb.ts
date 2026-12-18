export type Space = 'own' | 'sample';
export type RowStore = 'applications' | 'vacancies' | 'resumes';
export const ROW_STORES: RowStore[] = ['applications', 'vacancies', 'resumes'];

const DB_NAME: Record<Space, string> = { own: 'callback', sample: 'callback-sample' };
const SPACE_KEY = 'callback:space';
const VERSION = 1;

export interface Loaded {
  kv: Map<string, unknown>;
  rows: Record<RowStore, Array<{ id: string }>>;
  fresh: boolean;
}

let conn: IDBDatabase | null = null;

const failure = (error: DOMException | null) => error ?? new Error('IndexedDB request failed');
const done = async <T>(r: IDBRequest<T>) =>
  new Promise<T>((resolve, reject) => {
    r.addEventListener('success', () => resolve(r.result));
    r.addEventListener('error', () => reject(failure(r.error)));
  });
const committed = async (tx: IDBTransaction) =>
  new Promise<void>((resolve, reject) => {
    tx.addEventListener('complete', () => resolve());
    tx.addEventListener('error', () => reject(failure(tx.error)));
    tx.addEventListener('abort', () => reject(failure(tx.error)));
  });

export function currentSpace(): Space {
  try {
    return window.localStorage.getItem(SPACE_KEY) === 'sample' ? 'sample' : 'own';
  } catch {
    return 'own';
  }
}

export function setSpace(space: Space) {
  try {
    if (space === 'own') {
      window.localStorage.removeItem(SPACE_KEY);
    } else {
      window.localStorage.setItem(SPACE_KEY, space);
    }
  } catch {}
}

async function open(name: string): Promise<IDBDatabase> {
  const r = indexedDB.open(name, VERSION);
  r.onupgradeneeded = () => {
    const d = r.result;
    if (!d.objectStoreNames.contains('kv')) {
      d.createObjectStore('kv');
    }
    for (const s of ROW_STORES) {
      if (!d.objectStoreNames.contains(s)) {
        d.createObjectStore(s, { keyPath: 'id' });
      }
    }
  };
  return done(r);
}

export async function loadSpace(space: Space): Promise<Loaded> {
  const empty: Loaded = {
    kv: new Map(),
    rows: { applications: [], vacancies: [], resumes: [] },
    fresh: true,
  };
  try {
    conn = await open(DB_NAME[space]);
  } catch {
    conn = null;
    return empty;
  }
  conn.onversionchange = () => {
    conn?.close();
    window.location.reload();
  };
  const tx = conn.transaction(['kv', ...ROW_STORES], 'readonly');
  const kv = tx.objectStore('kv');
  const [keys, values, ...rows] = await Promise.all([
    done(kv.getAllKeys()),
    done(kv.getAll()),
    ...ROW_STORES.map(async (s) => done(tx.objectStore(s).getAll())),
  ]);
  const map = new Map(keys.map((k, i) => [k as string, values[i]]));
  return {
    kv: map,
    rows: Object.fromEntries(ROW_STORES.map((s, i) => [s, rows[i]])) as Loaded['rows'],
    fresh: map.size === 0 && rows.every((r) => r.length === 0),
  };
}

export async function writeIdb(ops: {
  kv?: Array<[string, unknown]>;
  rows?: Partial<Record<RowStore, { put: unknown[]; del: string[] }>>;
}) {
  if (!conn) {
    return;
  }
  const names = [...(ops.kv?.length ? ['kv'] : []), ...Object.keys(ops.rows ?? {})];
  if (names.length === 0) {
    return;
  }
  const tx = conn.transaction(names, 'readwrite');
  for (const [k, v] of ops.kv ?? []) {
    if (v === undefined) {
      tx.objectStore('kv').delete(k);
    } else {
      tx.objectStore('kv').put(v, k);
    }
  }
  for (const [s, { put, del }] of Object.entries(ops.rows ?? {})) {
    const store = tx.objectStore(s);
    for (const x of put) {
      store.put(x);
    }
    for (const id of del) {
      store.delete(id);
    }
  }
  try {
    await committed(tx);
  } catch (error: unknown) {
    console.error('[callback] local write failed', error);
  }
}

export async function readRows(): Promise<Loaded['rows'] | null> {
  if (!conn) {
    return null;
  }
  const tx = conn.transaction(ROW_STORES, 'readonly');
  const rows = await Promise.all(ROW_STORES.map(async (s) => done(tx.objectStore(s).getAll())));
  return Object.fromEntries(ROW_STORES.map((s, i) => [s, rows[i]])) as Loaded['rows'];
}

export async function wipeIdb() {
  if (!conn) {
    return;
  }
  const tx = conn.transaction(['kv', ...ROW_STORES], 'readwrite');
  for (const s of ['kv', ...ROW_STORES]) {
    tx.objectStore(s).clear();
  }
  await committed(tx);
}

export async function dropSample() {
  return new Promise<void>((resolve) => {
    const r = indexedDB.deleteDatabase(DB_NAME.sample);
    const finish = () => resolve();
    r.addEventListener('success', finish);
    r.addEventListener('error', finish);
    r.addEventListener('blocked', finish);
  });
}

export const channel: BroadcastChannel | null =
  typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('callback');
