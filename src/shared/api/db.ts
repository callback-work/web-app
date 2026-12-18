import type { Application, Resume, Vacancy } from '@/shared/model/types';
import { addDays } from '@/shared/lib/intl';
import { channel, currentSpace, readRows, writeIdb, ROW_STORES, type Loaded, type RowStore } from '@/shared/lib/idb';
import { readStored, writeStored } from '@/shared/lib/storage';

/**
 * The data of applications, jobs and resumes. Callback is local-first: it lives in IndexedDB of this browser
 * (see shared/lib/idb.ts), is read into memory on start, and every change is written through.
 */
export interface Db {
  version: number;
  applications: Application[];
  vacancies: Vacancy[];
  resumes: Resume[];
}

const VERSION = 3;
const space = currentSpace();

/**
 * F-53: upgrades of saved data, one step per version: MIGRATIONS[n] turns version n into n + 1.
 * When the shape of the data changes, raise VERSION and add a step here.
 */
export type SavedDb = Partial<Db> & Record<string, unknown>;
const MIGRATIONS: Record<number, (d: SavedDb) => void> = {};

/** Brings data of any version to the current shape. Used on start and when a backup is restored. */
export function migrateDb(saved: SavedDb): Db {
  const from = typeof saved.version === 'number' ? saved.version : 0;
  if (from < VERSION) {
    writeStored(`db.v${from}`, saved); // the copy before the upgrade, in case a step goes wrong
    for (let v = from; v < VERSION; v++) MIGRATIONS[v]?.(saved);
  }
  // Data from a newer Callback keeps its version, so this one does not mark it as its own.
  return {
    ...saved,
    version: Math.max(from, VERSION),
    applications: Array.isArray(saved.applications) ? saved.applications : [],
    vacancies: Array.isArray(saved.vacancies) ? saved.vacancies : [],
    resumes: Array.isArray(saved.resumes) ? saved.resumes : [],
  };
}

export const db: Db = { version: VERSION, applications: [], vacancies: [], resumes: [] };

/** What each record looked like when last written: a change writes only the records that differ. */
const written: Record<RowStore, Map<string, string>> = { applications: new Map(), vacancies: new Map(), resumes: new Map() };

function remember(rows: Loaded['rows']) {
  for (const s of ROW_STORES) written[s] = new Map(rows[s].map((x) => [x.id, JSON.stringify(x)]));
}

/** Called once on start with what the database holds. */
export function fillDb(rows: Loaded['rows']) {
  const saved: SavedDb = { version: readStored<number>('dbVersion', VERSION), ...rows } as SavedDb;
  const d = migrateDb(saved);
  Object.assign(db, d);
  remember(rows);
  if (saved.version !== d.version) persist();
}

let queued = false;

/** Writes what changed. Several changes in one task go in one transaction. */
export function persist() {
  if (queued) return;
  queued = true;
  queueMicrotask(() => {
    queued = false;
    const rows: Partial<Record<RowStore, { put: unknown[]; del: string[] }>> = {};
    for (const s of ROW_STORES) {
      const now = new Map((db[s] as { id: string }[]).map((x) => [x.id, JSON.stringify(x)]));
      const put = [...now].filter(([id, json]) => written[s].get(id) !== json).map(([id]) => JSON.parse(now.get(id)!));
      const del = [...written[s].keys()].filter((id) => !now.has(id));
      if (put.length || del.length) rows[s] = { put, del };
      written[s] = now;
    }
    if (!Object.keys(rows).length) return;
    if (readStored('dbVersion', 0) !== db.version) writeStored('dbVersion', db.version);
    void writeIdb({ rows }).then(() => channel?.postMessage({ type: 'rows', space }));
  });
}

/** Replaces all data, for a backup being restored. */
export function replaceDb(next: Db) {
  Object.assign(db, next);
  persist();
}

const listeners = new Set<() => void>();
/** Another tab changed the data: it has been read again, and whoever shows it should ask again. */
export function onDbChange(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

channel?.addEventListener('message', (e: MessageEvent<{ type?: string; space?: string }>) => {
  if (e.data?.type !== 'rows' || e.data.space !== space) return;
  void readRows().then((rows) => {
    if (!rows) return;
    Object.assign(db, rows);
    remember(rows);
    listeners.forEach((l) => l());
  });
});

export const uid = (p: string) => `${p}-${crypto.randomUUID().slice(0, 8)}`;
export const nowIso = () => new Date().toISOString();
export { addDays };
