import { createStore, useStore } from '@/shared/lib/store';
import { readStored, writeStored } from '@/shared/lib/storage';
import { db } from '@/shared/api/db';
import type { Resume } from '@/shared/model/types';

export type Format = 'office' | 'hybrid' | 'remote' | 'any';
export type Pace = 'calm' | 'normal' | 'hard';
export const PACE_PLAN: Record<Pace, number> = { calm: 3, normal: 6, hard: 10 };
export type Level = 'junior' | 'middle' | 'senior' | 'any';
export interface Profile {
  roles: string[];
  level: Level;
  cities: string;
  salary: number;
  salaryTo?: number;
  format: Format;
  pace: Pace;
  stop: string;
  until?: string;
  autosearch?: 'waiting' | 'off';
  employers: string[];
  hideEmployers: boolean;
}

export const employersOf = (r?: Resume) => [
  ...new Set(
    (r?.experience ?? [])
      .map((e) => e.company.trim())
      .filter((c) => c && !/проект|курс|фриланс|freelance|project|самозанят/i.test(c)),
  ),
];

export const profileStore = createStore<Profile>(
  {
    roles: [],
    level: 'junior',
    cities: '',
    salary: 0,
    format: 'any',
    pace: 'normal',
    stop: '',
    employers: employersOf(db.resumes.find((r) => r.main) ?? db.resumes[0]),
    hideEmployers: true,
  },
  'profile',
);
export const useProfile = <S>(select: (s: Profile) => S) => useStore(profileStore, select);

const old = readStored<{ pace?: Pace }>('today', {});
const oldPace = old.pace;
if (oldPace) {
  profileStore.set((s) => ({ ...s, pace: oldPace }));
  const { pace: _, ...rest } = old;
  writeStored('today', rest);
}
export const saveProfile = (p: Partial<Profile>) => profileStore.set((s) => ({ ...s, ...p }));
