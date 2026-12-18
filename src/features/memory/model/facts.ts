import { createStore, useStore } from '@/shared/lib/store';
import type { Resume, Vacancy } from '@/shared/model/types';
import type { Session } from '@/features/adaptation/model/store';
import { lines } from '@/features/events/model/debrief';
import type { Debrief } from '@/features/events/model/debrief';

export type FactSource = 'resume' | 'answer' | 'interview' | 'own';
export interface Fact {
  id: string;
  text: string;
  source: FactSource;
  origin: string;
  at: string;
  skills: string[];
  voice?: boolean;
}

const store = createStore<{ own: Fact[] }>({ own: [] }, 'memory');
export const useOwnFacts = () => useStore(store, (s) => s.own);
export function addFact(text: string, skills: string[], voice: boolean) {
  const f: Fact = {
    id: `own-${Date.now().toString(36)}`,
    text: text.trim(),
    source: 'own',
    origin: '',
    at: new Date().toISOString(),
    skills: skillsIn(text, skills),
    voice,
  };
  store.set((s) => ({ own: [f, ...s.own] }));
  return f;
}
export const removeFact = (id: string) =>
  store.set((s) => ({ own: s.own.filter((f) => f.id !== id) }));

const escape = (s: string) => s.replaceAll(/[.*+?^${}()|[\]\\]/g, String.raw`\$&`);
export function skillsIn(text: string, known: string[]): string[] {
  return known.filter(
    (k) =>
      k.trim() &&
      new RegExp(`(^|[^\\p{L}\\d])${escape(k.trim())}($|[^\\p{L}\\d])`, 'iu').test(text),
  );
}

export const isFact = (text: string) => (text.match(/\p{L}{2,}/gu) ?? []).length >= 3;

export function collectFacts(
  r: Resume | undefined,
  {
    sessions,
    vacancies,
    debriefs,
    own,
    known,
  }: {
    sessions: Record<string, Session>;
    vacancies: Vacancy[];
    debriefs: Debrief[];
    own: Fact[];
    known: string[];
  },
): Fact[] {
  const out: Fact[] = [...own];
  if (r) {
    for (const [i, x] of r.experience.entries()) {
      for (const [j, b] of x.bullets.entries()) {
        out.push({
          id: `r-${i}-${j}`,
          text: b,
          source: 'resume',
          origin: `${x.role}, ${x.company}`,
          at: r.updatedAt,
          skills: skillsIn(b, known),
        });
      }
    }
  }
  for (const s of Object.values(sessions)) {
    const v = vacancies.find((x) => x.id === s.vacancyId);
    for (const [gap, ans] of Object.entries(s.answers)) {
      if (ans.kind !== 'yes' || !ans.text.trim()) {
        continue;
      }
      out.push({
        id: `a-${s.vacancyId}-${gap}`,
        text: ans.text,
        source: 'answer',
        origin: v ? `${v.company} · ${gap}` : gap,
        at: s.generatedAt ?? s.exportedAt ?? '',
        skills: skillsIn(`${gap} ${ans.text}`, known),
      });
    }
  }
  for (const d of debriefs) {
    for (const [i, q] of lines(d.asked).entries()) {
      out.push({
        id: `d-${d.appId}-${i}`,
        text: q,
        source: 'interview',
        origin: d.company,
        at: d.at,
        skills: skillsIn(q, known),
      });
    }
  }
  return out.filter((f) => isFact(f.text));
}

export const factsFor = (facts: Fact[], skill: string) =>
  facts.filter(
    (f) =>
      f.source !== 'interview' &&
      (f.skills.some((s) => s.toLowerCase() === skill.toLowerCase()) ||
        skillsIn(f.text, [skill]).length > 0),
  );
