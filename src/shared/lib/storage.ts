import { channel, currentSpace, writeIdb, wipeIdb } from './idb';

/**
 * Small app state by key: settings, drafts, stores of features. It lives in IndexedDB (see idb.ts) and is read
 * into memory before the app starts, so reads stay synchronous.
 * A few keys belong to this device rather than to the data, and are needed before the data is open:
 * they stay in localStorage. localStorage can be missing or throw (private mode, sandboxed frames).
 */
const PREFIX = 'callback:';
const DEVICE = new Set(['theme', 'sidebarOpen', 'locale']);

const cache = new Map<string, unknown>();
const space = currentSpace();

type Message = { type: 'kv'; space: string; key: string; value: unknown };

/** Called once on start with what the database holds. */
export function fillStored(kv: Map<string, unknown>) {
  kv.forEach((v, k) => cache.set(k, v));
}

export function readStored<T>(key: string, fallback: T): T {
  if (DEVICE.has(key)) {
    try {
      const raw = window.localStorage.getItem(PREFIX + key);
      return raw == null ? fallback : (JSON.parse(raw) as T);
    } catch {
      return fallback;
    }
  }
  return cache.has(key) ? structuredClone(cache.get(key) as T) : fallback;
}

export function writeStored<T>(key: string, value: T): void {
  if (DEVICE.has(key)) {
    try { window.localStorage.setItem(PREFIX + key, JSON.stringify(value)); } catch { /* state lives in memory only */ }
    return;
  }
  // A copy: the caller may go on changing its object, the stored value must not change with it.
  const copy = value === undefined ? undefined : structuredClone(value);
  if (copy === undefined) cache.delete(key);
  else cache.set(key, copy);
  void writeIdb({ kv: [[key, copy]] });
  channel?.postMessage({ type: 'kv', space, key, value: copy } satisfies Message);
}

/** Another tab wrote this key. */
export function onStoredChange<T>(key: string, cb: (value: T | undefined) => void): void {
  try {
    if (DEVICE.has(key)) {
      // The browser fires `storage` only in the other tabs, never in the one that wrote.
      window.addEventListener('storage', (e) => {
        if (e.key !== PREFIX + key && e.key !== null) return;
        try { cb(e.newValue == null ? undefined : (JSON.parse(e.newValue) as T)); } catch { /* a broken value is ignored */ }
      });
      return;
    }
    channel?.addEventListener('message', (e: MessageEvent<Message>) => {
      if (e.data?.type !== 'kv' || e.data.space !== space || e.data.key !== key) return;
      if (e.data.value === undefined) cache.delete(key);
      else cache.set(key, e.data.value);
      cb(e.data.value as T | undefined);
    });
  } catch {
    /* no window: nothing to listen to */
  }
}

/** Every key with data in it: what a backup takes. Device keys are not data. */
export const storedKeys = () => [...cache.keys()];

/** Deletes all data of this space, and what older versions of Callback kept in localStorage. */
export async function clearStored(): Promise<void> {
  cache.clear();
  await wipeIdb();
  try {
    Object.keys(window.localStorage)
      .filter((k) => k.startsWith(PREFIX))
      .forEach((k) => window.localStorage.removeItem(k));
  } catch {
    /* nothing to clear */
  }
}

/**
 * Callback up to 0.7 kept everything in localStorage. On the first start with IndexedDB that data is copied over once;
 * the old keys are left as they are, as a copy, until the user deletes all data.
 */
export function legacyStored(): { kv: [string, unknown][]; db: unknown } | null {
  try {
    const keys = Object.keys(window.localStorage).filter((k) => k.startsWith(PREFIX));
    const kv: [string, unknown][] = [];
    let db: unknown = null;
    for (const full of keys) {
      const key = full.slice(PREFIX.length);
      if (DEVICE.has(key) || key === 'space' || /^db\.v\d+$/.test(key)) continue;
      let value: unknown;
      try { value = JSON.parse(window.localStorage.getItem(full) ?? 'null'); } catch { continue; }
      if (key === 'db') db = value;
      else kv.push([key, value]);
    }
    return kv.length || db ? { kv, db } : null;
  } catch {
    return null;
  }
}
