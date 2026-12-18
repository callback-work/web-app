import { channel, currentSpace, writeIdb, wipeIdb } from './idb';

const PREFIX = 'callback:';
const DEVICE = new Set(['theme', 'sidebarOpen', 'locale']);

const cache = new Map<string, unknown>();
const space = currentSpace();

interface Message {
  type: 'kv';
  space: string;
  key: string;
  value: unknown;
}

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
    try {
      window.localStorage.setItem(PREFIX + key, JSON.stringify(value));
    } catch {}
    return;
  }
  const copy = value === undefined ? undefined : structuredClone(value);
  if (copy === undefined) {
    cache.delete(key);
  } else {
    cache.set(key, copy);
  }
  void writeIdb({ kv: [[key, copy]] });
  channel?.postMessage({ type: 'kv', space, key, value: copy } satisfies Message);
}

export function onStoredChange<T>(key: string, cb: (value: T | undefined) => void): void {
  try {
    if (DEVICE.has(key)) {
      window.addEventListener('storage', (e) => {
        if (e.key !== PREFIX + key && e.key !== null) {
          return;
        }
        try {
          cb(e.newValue == null ? undefined : (JSON.parse(e.newValue) as T));
        } catch {}
      });
      return;
    }
    channel?.addEventListener('message', (e: MessageEvent<Message>) => {
      if (e.data?.type !== 'kv' || e.data.space !== space || e.data.key !== key) {
        return;
      }
      if (e.data.value === undefined) {
        cache.delete(key);
      } else {
        cache.set(key, e.data.value);
      }
      cb(e.data.value as T | undefined);
    });
  } catch {}
}

export const storedKeys = () => [...cache.keys()];

export async function clearStored(): Promise<void> {
  cache.clear();
  await wipeIdb();
  try {
    Object.keys(window.localStorage)
      .filter((k) => k.startsWith(PREFIX))
      .forEach((k) => window.localStorage.removeItem(k));
  } catch {}
}

export function legacyStored(): { kv: Array<[string, unknown]>; db: unknown } | null {
  try {
    const keys = Object.keys(window.localStorage).filter((k) => k.startsWith(PREFIX));
    const kv: Array<[string, unknown]> = [];
    let db: unknown = null;
    for (const full of keys) {
      const key = full.slice(PREFIX.length);
      if (DEVICE.has(key) || key === 'space' || /^db\.v\d+$/.test(key)) {
        continue;
      }
      let value: unknown;
      try {
        value = JSON.parse(window.localStorage.getItem(full) ?? 'null');
      } catch {
        continue;
      }
      if (key === 'db') {
        db = value;
      } else {
        kv.push([key, value]);
      }
    }
    return kv.length > 0 || db ? { kv, db } : null;
  } catch {
    return null;
  }
}
