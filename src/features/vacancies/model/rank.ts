import type { Vacancy } from '@/shared/model/types';
import type { Level, Profile } from '@/features/profile/model/store';

/** Russian role words and their English twins, so «Аналитик данных» finds «Data Analyst». */
const TWINS: Record<string, string> = { аналит: 'analyst', данн: 'data', продукт: 'product', разработ: 'developer', тестиров: 'qa', дизайн: 'designer', маркет: 'marketing' };
const stem = (w: string) => w.toLowerCase().slice(0, Math.max(4, Math.min(7, w.length - 2)));

export type FitReason = 'role' | 'city' | 'remote' | 'salary' | 'otherCity' | 'format' | 'salaryLow' | 'level' | 'stop' | 'employer';

/** Level words in a title. A title without one fits any level. */
const LEVELS: Record<Exclude<Level, 'any'>, RegExp> = {
  junior: /junior|младш|стаж[её]р|intern|начинающ/i,
  middle: /middle|мидл/i,
  senior: /senior|lead|ведущ|старш|руковод|head/i,
};
const listOf = (s: string) => s.split(/[,;]/).map((x) => x.trim().toLowerCase()).filter(Boolean);

/**
 * F-07: the score says how the resume fits the job, the profile says whether the job is wanted at all.
 * Ranking is the score moved by the profile: a wrong city or a salary well below the wish pushes a job down.
 */
export function profileFit(v: Vacancy, p: Profile): { delta: number; reasons: FitReason[] } {
  const reasons: FitReason[] = [];
  let delta = 0;
  const title = v.title.toLowerCase();
  const words = p.roles.flatMap((r) => r.split(/\s+/)).filter((w) => w.length > 3).map(stem);
  if (words.some((w) => title.includes(w) || Object.entries(TWINS).some(([ru, en]) => w.startsWith(ru) && title.includes(en)))) { delta += 5; reasons.push('role'); }
  const cities = p.cities.split(/[,;]/).map((c) => c.trim().toLowerCase()).filter(Boolean);
  if (v.format === 'remote') { delta += 3; reasons.push('remote'); }
  else if (!cities.length || cities.includes(v.city.toLowerCase())) { delta += 3; reasons.push('city'); }
  // A job read without the model may not say its city or format yet: nothing to hold against it.
  else if (v.city) { delta -= 12; reasons.push('otherCity'); }
  if (!v.quick && p.format !== 'any' && v.format !== 'remote' && v.format !== p.format && !(p.format === 'hybrid' && v.format === 'office')) { delta -= 5; reasons.push('format'); }
  const said = (Object.keys(LEVELS) as Exclude<Level, 'any'>[]).find((l) => LEVELS[l].test(v.title));
  if (p.level !== 'any' && said && said !== p.level) { delta -= 8; reasons.push('level'); }
  // A stop word is a no: the job sinks below every pick and is never prepared ahead.
  if (listOf(p.stop ?? '').some((w) => v.company.toLowerCase().includes(w) || title.includes(w))) { delta -= 40; reasons.push('stop'); }
  if (p.hideEmployers !== false && (p.employers ?? []).some((c) => v.company.toLowerCase() === c.toLowerCase())) { delta -= 40; reasons.push('employer'); }
  const top = v.salaryTo ?? v.salaryFrom;
  if (top && top < p.salary * 0.85) { delta -= 10; reasons.push('salaryLow'); }
  else if (v.salaryFrom && v.salaryFrom >= p.salary) { delta += 2; reasons.push('salary'); }
  return { delta, reasons };
}

/** F-50: a job the user asked never to see: a stop word or their own employer. Hidden from lists, not just pushed down. */
export const excluded = (v: Vacancy, p?: Profile) => !!p && profileFit(v, p).reasons.some((r) => r === 'stop' || r === 'employer');

export const rank = (v: Vacancy, p?: Profile) => (p ? v.score + profileFit(v, p).delta : v.score);
