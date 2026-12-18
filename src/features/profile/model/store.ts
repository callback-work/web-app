import { createStore, useStore } from '@/shared/lib/store';
import { readStored, writeStored } from '@/shared/lib/storage';
import { db } from '@/shared/api/db';
import type { Resume } from '@/shared/model/types';

export type Format = 'office' | 'hybrid' | 'remote' | 'any';
export type Pace = 'calm' | 'normal' | 'hard';
/** Applications per week for each pace. The one place the numbers live: the profile, the week plan and the navigator read them here. */
export const PACE_PLAN: Record<Pace, number> = { calm: 3, normal: 6, hard: 10 };
export type Level = 'junior' | 'middle' | 'senior' | 'any';
/**
 * F-14: the search profile. `salary`–`salaryTo` is the range, `stop` lists companies or title words not to offer,
 * `until` is the date the user wants an offer by.
 */
export interface Profile {
  roles: string[]; level: Level; cities: string; salary: number; salaryTo?: number; format: Format; pace: Pace;
  stop: string; until?: string; autosearch?: 'waiting' | 'off';
  /** F-50: current and former employers, never offered while `hideEmployers` is on. */
  employers: string[]; hideEmployers: boolean;
}

/** Real companies from the resume: study projects and freelance aren't employers anyone needs hidden. */
export const employersOf = (r?: Resume) =>
  [...new Set((r?.experience ?? []).map((e) => e.company.trim()).filter((c) => c && !/проект|курс|фриланс|freelance|project|самозанят/i.test(c)))];

export const profileStore = createStore<Profile>({ roles: [], level: 'junior', cities: '', salary: 0, format: 'any', pace: 'normal', stop: '',
  employers: employersOf(db.resumes.find((r) => r.main) ?? db.resumes[0]), hideEmployers: true }, 'profile');
export const useProfile = <S,>(select: (s: Profile) => S) => useStore(profileStore, select);

// The pace used to live in Today's state too. The week plan is where it was actually used, so that value wins once.
const old = readStored<{ pace?: Pace }>('today', {});
if (old.pace) {
  profileStore.set((s) => ({ ...s, pace: old.pace! }));
  const { pace: _, ...rest } = old;
  writeStored('today', rest);
}
export const saveProfile = (p: Partial<Profile>) => profileStore.set((s) => ({ ...s, ...p }));
