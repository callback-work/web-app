import { db, migrateDb, replaceDb } from '@/shared/api/db';
import type { SavedDb } from '@/shared/api/db';
import { readStored, storedKeys, writeStored } from '@/shared/lib/storage';

const SKIP = /^(demo|supportDraft|lastBackup|dbVersion|db\.v\d+|deviceKey|secrets)$/;

interface Plain {
  app: 'callback';
  version: 1;
  createdAt: string;
  db: unknown;
  stores: Record<string, unknown>;
}
interface Sealed {
  app: 'callback';
  version: 1;
  createdAt: string;
  sealed: { salt: string; iv: string; data: string };
}

const b64 = (b: ArrayBuffer | Uint8Array) =>
  btoa(String.fromCodePoint(...new Uint8Array(b instanceof Uint8Array ? b : new Uint8Array(b))));
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.codePointAt(0) ?? 0);

async function keyFrom(password: string, salt: Uint8Array) {
  const base = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveKey'],
  );
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: salt as BufferSource, iterations: 150_000, hash: 'SHA-256' },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

export async function makeBackup(password?: string): Promise<Blob> {
  const stores: Record<string, unknown> = Object.fromEntries(
    storedKeys()
      .filter((k) => !SKIP.test(k))
      .map((k) => [k, readStored<unknown>(k, null)]),
  );
  if (!password) {
    const models = stores.models as { keys?: unknown[] } | null;
    if (models) {
      stores.models = { ...models, keys: [] };
    }
  }
  const plain: Plain = {
    app: 'callback',
    version: 1,
    createdAt: new Date().toISOString(),
    db,
    stores,
  };
  if (!password) {
    return new Blob([JSON.stringify(plain, null, 2)], { type: 'application/json' });
  }
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    await keyFrom(password, salt),
    new TextEncoder().encode(JSON.stringify(plain)),
  );
  const sealed: Sealed = {
    app: 'callback',
    version: 1,
    createdAt: plain.createdAt,
    sealed: { salt: b64(salt), iv: b64(iv), data: b64(data) },
  };
  return new Blob([JSON.stringify(sealed)], { type: 'application/json' });
}

export type ReadResult =
  | { ok: true; backup: Plain }
  | { ok: false; reason: 'broken' | 'password' | 'wrong' };

export async function readBackup(text: string, password?: string): Promise<ReadResult> {
  let parsed: Plain | Sealed;
  try {
    parsed = JSON.parse(text) as Plain | Sealed;
  } catch {
    return { ok: false, reason: 'broken' };
  }
  if (parsed?.app !== 'callback') {
    return { ok: false, reason: 'broken' };
  }
  if ('sealed' in parsed) {
    if (!password) {
      return { ok: false, reason: 'password' };
    }
    try {
      const s = parsed.sealed;
      const plain = await crypto.subtle.decrypt(
        { name: 'AES-GCM', iv: unb64(s.iv) },
        await keyFrom(password, unb64(s.salt)),
        unb64(s.data),
      );
      const backup = JSON.parse(new TextDecoder().decode(plain)) as Plain;
      return { ok: true, backup };
    } catch {
      return { ok: false, reason: 'wrong' };
    }
  }
  return 'db' in parsed ? { ok: true, backup: parsed } : { ok: false, reason: 'broken' };
}

export function applyBackup(b: Plain) {
  replaceDb(migrateDb(b.db as SavedDb));
  for (const [k, v] of Object.entries(b.stores)) {
    if (v != null && !SKIP.test(k)) {
      writeStored(k, v);
    }
  }
}

export const backupName = () => `callback-${new Date().toISOString().slice(0, 10)}.json`;
export const lastBackup = () => readStored<string | null>('lastBackup', null);
export const markBackup = () => writeStored('lastBackup', new Date().toISOString());
