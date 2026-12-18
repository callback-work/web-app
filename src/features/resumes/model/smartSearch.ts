import type { Resume, Vacancy } from '@/shared/model/types';
import type { Profile } from '@/features/profile/model/store';
import { profileFit } from '@/features/vacancies/model/rank';

export interface SmartTips {
  targets: number;
  title?: { now: string; top: string; n: number };
  add: Array<{ skill: string; n: number; fact: string }>;
  missing: Array<{ skill: string; n: number }>;
  salary?: number;
}

const LATIN = /[A-Za-z][A-Za-z0-9+#]*(?:[ /][A-Z][A-Za-z0-9+#]*)?/g;
const NOT_SKILL = /^(стаж|опыт|junior|senior|middle|уровень)/i;
const low = (s: string) => s.toLowerCase();

export type SkillHas = 'skills' | 'fact' | 'none';
export interface Demand {
  skill: string;
  n: number;
  has: SkillHas;
  fact?: string;
}

export function skillDemand(targets: Vacancy[], r: Resume, min = 2): Demand[] {
  const count = new Map<string, { skill: string; n: number }>();
  for (const v of targets) {
    const words = [
      ...v.matched,
      ...v.gaps.map((g) => g.text),
      ...v.requirements.flatMap((x) => x.match(LATIN) ?? []),
    ].filter((w) => w.length <= 24 && !NOT_SKILL.test(w));
    const firsts = new Map<string, string>();
    for (const x of words) {
      if (!firsts.has(low(x))) {
        firsts.set(low(x), x);
      }
    }
    for (const [w, skill] of firsts) {
      const c = count.get(w) ?? { skill, n: 0 };
      count.set(w, { ...c, n: c.n + 1 });
    }
  }
  const skills = new Set(r.skills.map(low));
  const lines = r.experience.flatMap((e) => [e.role, ...e.bullets]);
  return [...count.values()]
    .filter((c) => c.n >= min)
    .toSorted((a, b) => b.n - a.n)
    .map((c) => {
      if (skills.has(low(c.skill))) {
        return { ...c, has: 'skills' as const };
      }
      const fact = lines.find((l) => low(l).includes(low(c.skill)));
      return fact ? { ...c, has: 'fact' as const, fact } : { ...c, has: 'none' as const };
    });
}

export function smartTips(vacancies: Vacancy[], r: Resume, p: Profile): SmartTips {
  const open = vacancies.filter((v) => !v.hidden && !v.closed);
  const byRole = open.filter((v) => profileFit(v, p).reasons.includes('role'));
  const targets = (byRole.length >= 3 ? byRole : open).slice(0, 30);

  const titles = new Map<string, number>();
  for (const v of targets) {
    titles.set(v.title, (titles.get(v.title) ?? 0) + 1);
  }
  const [top, n] = [...titles].toSorted((a, b) => b[1] - a[1])[0] ?? [];
  const title = top && low(top) !== low(r.role) && n >= 2 ? { now: r.role, top, n } : undefined;

  const demand = skillDemand(targets, r);
  const add = demand.flatMap((d) =>
    d.has === 'fact' && d.fact !== undefined ? [{ skill: d.skill, n: d.n, fact: d.fact }] : [],
  );
  const missing = demand.filter((d) => d.has === 'none').map((d) => ({ skill: d.skill, n: d.n }));
  return {
    targets: targets.length,
    title,
    add: add.slice(0, 4),
    missing: missing.slice(0, 4),
    salary: p.salary || undefined,
  };
}
