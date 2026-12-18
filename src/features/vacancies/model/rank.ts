import type { Vacancy } from '@/shared/model/types';
import type { Level, Profile } from '@/features/profile/model/store';

const TWINS: Record<string, string> = {
  аналит: 'analyst',
  данн: 'data',
  продукт: 'product',
  разработ: 'developer',
  тестиров: 'qa',
  дизайн: 'designer',
  маркет: 'marketing',
};
const stem = (w: string) => w.toLowerCase().slice(0, Math.max(4, Math.min(7, w.length - 2)));

export type FitReason =
  | 'role'
  | 'city'
  | 'remote'
  | 'salary'
  | 'otherCity'
  | 'format'
  | 'salaryLow'
  | 'level'
  | 'stop'
  | 'employer';

const LEVELS: Record<Exclude<Level, 'any'>, RegExp> = {
  junior: /junior|младш|стаж[её]р|intern|начинающ/i,
  middle: /middle|мидл/i,
  senior: /senior|lead|ведущ|старш|руковод|head/i,
};
const listOf = (s: string) =>
  s
    .split(/[,;]/)
    .map((x) => x.trim().toLowerCase())
    .filter(Boolean);

export function profileFit(v: Vacancy, p: Profile): { delta: number; reasons: FitReason[] } {
  const reasons: FitReason[] = [];
  let delta = 0;
  const title = v.title.toLowerCase();
  const words = p.roles
    .flatMap((r) => r.split(/\s+/))
    .filter((w) => w.length > 3)
    .map(stem);
  if (
    words.some(
      (w) =>
        title.includes(w) ||
        Object.entries(TWINS).some(([ru, en]) => w.startsWith(ru) && title.includes(en)),
    )
  ) {
    delta += 5;
    reasons.push('role');
  }
  const cities = p.cities
    .split(/[,;]/)
    .map((c) => c.trim().toLowerCase())
    .filter(Boolean);
  if (v.format === 'remote') {
    delta += 3;
    reasons.push('remote');
  } else if (cities.length === 0 || cities.includes(v.city.toLowerCase())) {
    delta += 3;
    reasons.push('city');
  } else if (v.city) {
    delta -= 12;
    reasons.push('otherCity');
  }
  if (
    !v.quick &&
    p.format !== 'any' &&
    v.format !== 'remote' &&
    v.format !== p.format &&
    !(p.format === 'hybrid' && v.format === 'office')
  ) {
    delta -= 5;
    reasons.push('format');
  }
  const said = (Object.keys(LEVELS) as Array<Exclude<Level, 'any'>>).find((l) =>
    LEVELS[l].test(v.title),
  );
  if (p.level !== 'any' && said && said !== p.level) {
    delta -= 8;
    reasons.push('level');
  }
  if (listOf(p.stop ?? '').some((w) => v.company.toLowerCase().includes(w) || title.includes(w))) {
    delta -= 40;
    reasons.push('stop');
  }
  if (
    p.hideEmployers &&
    (p.employers ?? []).some((c) => v.company.toLowerCase() === c.toLowerCase())
  ) {
    delta -= 40;
    reasons.push('employer');
  }
  const top = v.salaryTo ?? v.salaryFrom;
  if (top && top < p.salary * 0.85) {
    delta -= 10;
    reasons.push('salaryLow');
  } else if (v.salaryFrom && v.salaryFrom >= p.salary) {
    delta += 2;
    reasons.push('salary');
  }
  return { delta, reasons };
}

export const excluded = (v: Vacancy, p?: Profile) =>
  p !== undefined && profileFit(v, p).reasons.some((r) => r === 'stop' || r === 'employer');

export const rank = (v: Vacancy, p?: Profile) => (p ? v.score + profileFit(v, p).delta : v.score);
