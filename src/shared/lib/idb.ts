export type Space = 'own' | 'sample';
export type RowStore = 'applications' | 'vacancies' | 'resumes';
export const ROW_STORES: RowStore[] = ['applications', 'vacancies', 'resumes'];

const DB_NAME: Record<Space, string> = { own: 'callback', sample: 'callback-sample' };
const SPACE_KEY = 'callback:space';
const VERSION = 1;

export interface Loaded {
  kv: Map<string, unknown>;
  rows: Record<RowStore, { id: string }[]>;
  fresh: boolean;
}

let conn: IDBDatabase | null = null;

const done = <T>(r: IDBRequest<T>) =>
  new Promise<T>((ok, fail) => {
    r.onsuccess = () => ok(r.result);
    r.onerror = () => fail(r.error);
  });
const committed = (tx: IDBTransaction) =>
  new Promise<void>((ok, fail) => {
    tx.oncomplete = () => ok();
    tx.onerror = () => fail(tx.error);
    tx.onabort = () => fail(tx.error);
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
    if (space === 'own') window.localStorage.removeItem(SPACE_KEY);
    else window.localStorage.setItem(SPACE_KEY, space);
  } catch {}
}

function open(name: string): Promise<IDBDatabase> {
  const r = indexedDB.open(name, VERSION);
  r.onupgradeneeded = () => {
    const d = r.result;
    if (!d.objectStoreNames.contains('kv')) d.createObjectStore('kv');
    for (const s of ROW_STORES)
      if (!d.objectStoreNames.contains(s)) d.createObjectStore(s, { keyPath: 'id' });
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
    ...ROW_STORES.map((s) => done(tx.objectStore(s).getAll())),
  ]);
  const map = new Map(keys.map((k, i) => [String(k), values[i]]));
  return {
    kv: map,
    rows: Object.fromEntries(ROW_STORES.map((s, i) => [s, rows[i]])) as Loaded['rows'],
    fresh: map.size === 0 && rows.every((r) => !r.length),
  };
}

export function writeIdb(ops: {
  kv?: [string, unknown | undefined][];
  rows?: Partial<Record<RowStore, { put: unknown[]; del: string[] }>>;
}) {
  if (!conn) return Promise.resolve();
  const names = [...(ops.kv?.length ? ['kv'] : []), ...Object.keys(ops.rows ?? {})];
  if (!names.length) return Promise.resolve();
  const tx = conn.transaction(names, 'readwrite');
  for (const [k, v] of ops.kv ?? []) {
    if (v === undefined) tx.objectStore('kv').delete(k);
    else tx.objectStore('kv').put(v, k);
  }
  for (const [s, { put, del }] of Object.entries(ops.rows ?? {})) {
    const store = tx.objectStore(s);
    put.forEach((x) => store.put(x));
    del.forEach((id) => store.delete(id));
  }
  return committed(tx).catch((e) => console.error('[callback] local write failed', e));
}

export async function readRows(): Promise<Loaded['rows'] | null> {
  if (!conn) return null;
  const tx = conn.transaction(ROW_STORES, 'readonly');
  const rows = await Promise.all(ROW_STORES.map((s) => done(tx.objectStore(s).getAll())));
  return Object.fromEntries(ROW_STORES.map((s, i) => [s, rows[i]])) as Loaded['rows'];
}

export async function wipeIdb() {
  if (!conn) return;
  const tx = conn.transaction(['kv', ...ROW_STORES], 'readwrite');
  ['kv', ...ROW_STORES].forEach((s) => tx.objectStore(s).clear());
  await committed(tx);
}

export function dropSample() {
  return new Promise<void>((ok) => {
    const r = indexedDB.deleteDatabase(DB_NAME.sample);
    r.onsuccess = r.onerror = r.onblocked = () => ok();
  });
}

export const channel: BroadcastChannel | null =
  typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('callback');
