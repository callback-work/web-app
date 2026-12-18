import { describe, it, expect, vi, beforeEach } from 'vitest';
import { db, replaceDb } from '@/shared/api/db';
import { readStored, storedKeys, writeStored } from '@/shared/lib/storage';
import type { Application } from '@/shared/model/types';
import { applyBackup, backupName, lastBackup, makeBackup, markBackup, readBackup } from './backup';

const app = {
  id: 'a1',
  company: 'Альфа',
  title: 'Аналитик',
  city: 'Москва',
  source: 'hh',
  status: 'sent',
  archived: false,
  history: [],
} as Application;

beforeEach(() => {
  storedKeys().forEach((k) => writeStored(k, undefined));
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
    const text = await (await makeBackup()).text();
    const parsed = JSON.parse(text);
    expect(parsed).toMatchObject({ app: 'callback', version: 1, db: { applications: [app] } });
    expect(Object.keys(parsed.stores).sort()).toStrictEqual(['models', 'profile']);
    expect(parsed.stores.models).toStrictEqual({ mode: 'keys', keys: [] });
    const r = await readBackup(text);
    expect(r.ok && r.backup.stores.profile).toStrictEqual({ roles: ['Аналитик'] });
  });

  it('seals with a password, keeping api keys', async () => {
    const text = await (await makeBackup('secret')).text();
    expect(text).not.toContain('Альфа');
    expect(JSON.parse(text).sealed).toStrictEqual({
      salt: expect.any(String),
      iv: expect.any(String),
      data: expect.any(String),
    });
    await expect(readBackup(text)).resolves.toStrictEqual({ ok: false, reason: 'password' });
    await expect(readBackup(text, 'wrong')).resolves.toStrictEqual({ ok: false, reason: 'wrong' });
    const r = await readBackup(text, 'secret');
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.backup.stores.models).toStrictEqual({ mode: 'keys', keys: [{ id: 'k1' }] });
      expect((r.backup.db as { applications: Application[] }).applications[0].company).toBe(
        'Альфа',
      );
    }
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
    const r = await readBackup(await (await makeBackup()).text());
    if (!r.ok) {
      throw new Error('backup');
    }
    replaceDb({ version: 3, applications: [], vacancies: [], resumes: [] });
    writeStored('profile', { roles: [] });
    applyBackup({
      ...r.backup,
      stores: { ...r.backup.stores, demo: { plan: 'pro' }, empty: null, theme2: 1 },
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
