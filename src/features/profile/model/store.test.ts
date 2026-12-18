import { describe, it, expect, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import type { Resume } from '@/shared/model/types';

const resume = (main: boolean, companies: string[]) =>
  ({
    id: companies.join(','),
    main,
    experience: companies.map((company) => ({ company, role: '', from: '', bullets: [] })),
  }) as unknown as Resume;

async function load(kv: Array<[string, unknown]> = [], resumes: Resume[] = []) {
  vi.resetModules();
  const storage = await import('@/shared/lib/storage');
  storage.fillStored(new Map(kv));
  const { db } = await import('@/shared/api/db');
  db.resumes = resumes;
  return { storage, ...(await import('./store')) };
}

describe('employersOf', () => {
  it('lists real employers once, without projects and courses', async () => {
    const { employersOf } = await load();
    expect(
      employersOf(
        resume(true, [
          ' Ритейл Медиа ',
          'Ритейл Медиа',
          'Учебный проект',
          'Курс Нетологии',
          'Freelance',
          'Самозанятый',
          '',
          'Альфа',
        ]),
      ),
    ).toStrictEqual(['Ритейл Медиа', 'Альфа']);
    expect(employersOf(undefined)).toStrictEqual([]);
  });
});

describe('profile store', () => {
  it('defaults employers to the main resume', async () => {
    const { profileStore } = await load([], [resume(false, ['Бета']), resume(true, ['Альфа'])]);
    expect(profileStore.get()).toMatchObject({
      roles: [],
      level: 'junior',
      pace: 'normal',
      format: 'any',
      employers: ['Альфа'],
      hideEmployers: true,
    });
  });

  it('falls back to the first resume', async () => {
    const { profileStore } = await load([], [resume(false, ['Бета'])]);
    expect(profileStore.get().employers).toStrictEqual(['Бета']);
  });

  it('moves pace from the legacy today store', async () => {
    const { profileStore, storage } = await load([
      ['today', { pace: 'hard', other: 1 }],
      ['profile', { roles: ['Аналитик'] }],
    ]);
    expect(profileStore.get()).toMatchObject({ pace: 'hard', roles: ['Аналитик'] });
    expect(storage.readStored('today', null)).toStrictEqual({ other: 1 });
    expect(storage.readStored<{ pace: string }>('profile', { pace: '' }).pace).toBe('hard');
  });

  it('saves partial updates', async () => {
    const { saveProfile, useProfile, storage } = await load();
    const { result } = renderHook(() => useProfile((s) => s.salary));
    act(() => saveProfile({ salary: 90_000 }));
    expect(result.current).toBe(90_000);
    expect(storage.readStored<{ salary: number }>('profile', { salary: 0 }).salary).toBe(90_000);
  });
});
