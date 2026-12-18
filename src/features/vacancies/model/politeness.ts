import type { Application } from '@/shared/model/types';

const DAY = 86_400_000;
const ANSWERS = ['test_task', 'invited', 'interview', 'offer', 'rejected'];

/**
 * F-08: does the employer answer at all. Counted on Callback users' applications on the server;
 * demo numbers until the server has them.
 */
const SERVER: Record<string, { answered: number; total: number }> = {
  'Альфа Лаб': { answered: 41, total: 52 },
  'Финтех Плюс': { answered: 18, total: 47 },
  'Северный код': { answered: 9, total: 31 },
  'Озеро данных': { answered: 4, total: 26 },
};

export type Politeness = { answered: number; total: number; source: 'mine' | 'users' };

/**
 * Your own applications come first: an application counts once it got an answer or has been silent for two weeks.
 * Without your own history, the numbers from other users, if there are enough of them.
 */
export function politeness(company: string, apps: Application[], now = Date.now()): Politeness | null {
  const mine = apps.filter((a) => a.company === company && a.status !== 'saved');
  const answered = mine.filter((a) => a.history.some((e) => ANSWERS.includes(e.status))).length;
  const settled = mine.filter((a) => a.history.some((e) => ANSWERS.includes(e.status)) || now - new Date(a.history[0].at).getTime() > 14 * DAY).length;
  if (settled > 0) return { answered, total: settled, source: 'mine' };
  const s = SERVER[company];
  return s && s.total >= 20 ? { ...s, source: 'users' } : null;
}
