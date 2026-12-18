import { describe, it, expect, vi, beforeEach } from 'vitest';
import { db, replaceDb } from '@/shared/api/db';
import { readStored, storedKeys, writeStored } from '@/shared/lib/storage';
import type { Application } from '@/shared/model/types';
import { applyBackup, backupName, lastBackup, makeBackup, markBackup, readBackup } from './backup';

const app: Application = {
  id: 'a1',
  company: 'Альфа',
  title: 'Аналитик',
  city: 'Москва',
  source: 'hh',
  status: 'sent',
  archived: false,
  history: [],
};
const backupText = async (password?: string) => {
  const blob = await makeBackup(password);
  return blob.text();
};
const restored = async (text: string, password?: string) => {
  const r = await readBackup(text, password);
  if (!r.ok) {
    throw new Error(r.reason);
  }
  return r.backup;
};

beforeEach(() => {
  for (const k of storedKeys()) {
    writeStored(k, undefined);
  }
  replaceDb({ version: 3, applications: [app], vacancies: [], resumes: [] });
  writeStored('profile', { roles: ['Аналитик'] });
  writeStored('models', { mode: 'keys', keys: [{ id: 'k1' }] });
  writeStored('demo', { plan: 'free' });
  writeStored('secrets', { k1: 'x' });
  writeStored('supportDraft', 'draft');
  writeStored('lastBackup', '2026-01-01');
});

describe('makeBackup / readBackup', () => {
  it('writes a plain backup without service keys and api keys', async () => {
    const text = await backupText();
    const parsed = JSON.parse(text);
    expect(parsed).toMatchObject({ app: 'callback', version: 1, db: { applications: [app] } });
    expect(Object.keys(parsed.stores).toSorted()).toStrictEqual(['models', 'profile']);
    expect(parsed.stores.models).toStrictEqual({ mode: 'keys', keys: [] });
    const backup = await restored(text);
    expect(backup.stores.profile).toStrictEqual({ roles: ['Аналитик'] });
  });

  it('seals with a password, keeping api keys', async () => {
    const text = await backupText('secret');
    expect(text).not.toContain('Альфа');
    expect(JSON.parse(text).sealed).toStrictEqual({
      salt: expect.any(String),
      iv: expect.any(String),
      data: expect.any(String),
    });
    await expect(readBackup(text)).resolves.toStrictEqual({ ok: false, reason: 'password' });
    await expect(readBackup(text, 'wrong')).resolves.toStrictEqual({ ok: false, reason: 'wrong' });
    const backup = await restored(text, 'secret');
    expect(backup.stores.models).toStrictEqual({ mode: 'keys', keys: [{ id: 'k1' }] });
    expect((backup.db as { applications: Application[] }).applications[0].company).toBe('Альфа');
  });

  it('rejects broken files', async () => {
    await expect(readBackup('not json')).resolves.toStrictEqual({ ok: false, reason: 'broken' });
    await expect(readBackup('null')).resolves.toStrictEqual({ ok: false, reason: 'broken' });
    await expect(readBackup(JSON.stringify({ app: 'other', db: {} }))).resolves.toStrictEqual({
      ok: false,
      reason: 'broken',
    });
    await expect(
      readBackup(JSON.stringify({ app: 'callback', stores: {} })),
    ).resolves.toStrictEqual({
      ok: false,
      reason: 'broken',
    });
  });
});

describe('applyBackup', () => {
  it('restores rows and stores, skipping service keys and empty values', async () => {
    const backup = await restored(await backupText());
    replaceDb({ version: 3, applications: [], vacancies: [], resumes: [] });
    writeStored('profile', { roles: [] });
    applyBackup({
      ...backup,
      stores: { ...backup.stores, demo: { plan: 'pro' }, empty: null, theme2: 1 },
    });
    expect(db.applications).toStrictEqual([app]);
    expect(readStored('profile', null)).toStrictEqual({ roles: ['Аналитик'] });
    expect(readStored('demo', null)).toStrictEqual({ plan: 'free' });
    expect(readStored('empty', 'none')).toBe('none');
    expect(readStored('theme2', 0)).toBe(1);
  });

  it('migrates old db shapes', () => {
    applyBackup({
      app: 'callback',
      version: 1,
      createdAt: '',
      db: { applications: 'oops' },
      stores: {},
    });
    expect(db).toMatchObject({ version: 3, applications: [], vacancies: [], resumes: [] });
  });
});

describe('backup helpers', () => {
  it('names the file by date and remembers the last backup', () => {
    vi.useFakeTimers({ now: new Date('2026-12-18T10:00:00Z') });
    expect(backupName()).toBe('callback-2026-12-18.json');
    markBackup();
    expect(lastBackup()).toBe('2026-12-18T10:00:00.000Z');
    vi.useRealTimers();
  });
});
