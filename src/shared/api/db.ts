import type { Application, Resume, Vacancy } from '@/shared/model/types';
import { channel, currentSpace, readRows, writeIdb, ROW_STORES } from '@/shared/lib/idb';
import type { Loaded, RowStore } from '@/shared/lib/idb';
import { readStored, writeStored } from '@/shared/lib/storage';

export interface Db {
  version: number;
  applications: Application[];
  vacancies: Vacancy[];
  resumes: Resume[];
}

const VERSION = 3;
const space = currentSpace();

export type SavedDb = Partial<Db> & Record<string, unknown>;
const MIGRATIONS: Record<number, (d: SavedDb) => void> = {};

export function migrateDb(saved: SavedDb): Db {
  const from = typeof saved.version === 'number' ? saved.version : 0;
  if (from < VERSION) {
    writeStored(`db.v${from}`, saved);
    for (let v = from; v < VERSION; v += 1) {
      MIGRATIONS[v]?.(saved);
    }
  }
  return {
    ...saved,
    version: Math.max(from, VERSION),
    applications: Array.isArray(saved.applications) ? saved.applications : [],
    vacancies: Array.isArray(saved.vacancies) ? saved.vacancies : [],
    resumes: Array.isArray(saved.resumes) ? saved.resumes : [],
  };
}

export const db: Db = { version: VERSION, applications: [], vacancies: [], resumes: [] };

const written: Record<RowStore, Map<string, string>> = {
  applications: new Map(),
  vacancies: new Map(),
  resumes: new Map(),
};

function remember(rows: Loaded['rows']) {
  for (const s of ROW_STORES) {
    written[s] = new Map(rows[s].map((x) => [x.id, JSON.stringify(x)]));
  }
}

export function fillDb(rows: Loaded['rows']) {
  const saved = { version: readStored<number>('dbVersion', VERSION), ...rows };
  const d = migrateDb(saved as SavedDb);
  Object.assign(db, d);
  remember(rows);
  if (saved.version !== d.version) {
    writeStored('dbVersion', d.version);
    persist();
  }
}

let queued = false;

export function persist() {
  if (queued) {
    return;
  }
  queued = true;
  queueMicrotask(() => {
    queued = false;
    const rows: Partial<Record<RowStore, { put: unknown[]; del: string[] }>> = {};
    for (const s of ROW_STORES) {
      const now = new Map((db[s] as Array<{ id: string }>).map((x) => [x.id, JSON.stringify(x)]));
      const put = [...now]
        .filter(([id, json]) => written[s].get(id) !== json)
        .map(([, json]) => JSON.parse(json) as unknown);
      const del = [...written[s].keys()].filter((id) => !now.has(id));
      if (put.length > 0 || del.length > 0) {
        rows[s] = { put, del };
      }
      written[s] = now;
    }
    if (Object.keys(rows).length === 0) {
      return;
    }
    if (readStored('dbVersion', 0) !== db.version) {
      writeStored('dbVersion', db.version);
    }
    void writeAndTell(rows);
  });
}

async function writeAndTell(rows: Partial<Record<RowStore, { put: unknown[]; del: string[] }>>) {
  await writeIdb({ rows });
  channel?.postMessage({ type: 'rows', space });
}

export function replaceDb(next: Db) {
  Object.assign(db, next);
  persist();
}

const listeners = new Set<() => void>();
export function onDbChange(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

channel?.addEventListener('message', (e: MessageEvent<{ type?: string; space?: string }>) => {
  if (e.data?.type !== 'rows' || e.data.space !== space) {
    return;
  }
  void reload();
});

async function reload() {
  const rows = await readRows();
  if (!rows) {
    return;
  }
  Object.assign(db, rows);
  remember(rows);
  for (const l of listeners) {
    l();
  }
}

export const uid = (p: string) => `${p}-${crypto.randomUUID().slice(0, 8)}`;
export const nowIso = () => new Date().toISOString();
export { addDays } from '@/shared/lib/intl';
