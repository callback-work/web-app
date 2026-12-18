import { createStore, useStore } from '@/shared/lib/store';
import type { Resume, Vacancy } from '@/shared/model/types';
import type { Session } from '@/features/adaptation/model/store';
import { lines, type Debrief } from '@/features/events/model/debrief';

/**
 * F-17: career memory. Every fact about the user with where it came from: the resume, an answer given during adaptation,
 * an interview debrief, or something the user told Callback directly (typed or said aloud).
 * Materials are assembled only from these facts, so every line in a resume can be traced back to one of them.
 */
export type FactSource = 'resume' | 'answer' | 'interview' | 'own';
export interface Fact {
  id: string;
  text: string;
  source: FactSource;
  /** Where exactly: the resume file, the job the answer was given for, the company of the interview. */
  origin: string;
  at: string;
  /** Skills the fact proves, found by name in its text. */
  skills: string[];
  /** Typed or dictated. Only for own facts. */
  voice?: boolean;
}

const store = createStore<{ own: Fact[] }>({ own: [] }, 'memory');
export const useOwnFacts = () => useStore(store, (s) => s.own);
export function addFact(text: string, skills: string[], voice: boolean) {
  const f: Fact = { id: `own-${Date.now().toString(36)}`, text: text.trim(), source: 'own', origin: '', at: new Date().toISOString(), skills: skillsIn(text, skills), voice };
  store.set((s) => ({ own: [f, ...s.own] }));
  return f;
}
export const removeFact = (id: string) => store.set((s) => ({ own: s.own.filter((f) => f.id !== id) }));

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** A skill is in a fact when its name stands as a word: «R» must not match every «р» in the text. */
export function skillsIn(text: string, known: string[]): string[] {
  return known.filter((k) => k.trim() && new RegExp(`(^|[^\\p{L}\\d])${escape(k.trim())}($|[^\\p{L}\\d])`, 'iu').test(text));
}

/** A fact says something in words: «123123» or «ок» typed to get past a question is not one. */
export const isFact = (text: string) => (text.match(/\p{L}{2,}/gu) ?? []).length >= 3;

export function collectFacts(r: Resume | undefined, sessions: Record<string, Session>, vacancies: Vacancy[], debriefs: Debrief[], own: Fact[], known: string[]): Fact[] {
  const out: Fact[] = [...own];
  r?.experience.forEach((x, i) => x.bullets.forEach((b, j) => out.push({
    id: `r-${i}-${j}`, text: b, source: 'resume', origin: `${x.role}, ${x.company}`, at: r.updatedAt, skills: skillsIn(`${b}`, known),
  })));
  for (const s of Object.values(sessions)) {
    const v = vacancies.find((x) => x.id === s.vacancyId);
    for (const [gap, ans] of Object.entries(s.answers)) {
      if (ans.kind !== 'yes' || !ans.text.trim()) continue;
      out.push({ id: `a-${s.vacancyId}-${gap}`, text: ans.text, source: 'answer', origin: v ? `${v.company} · ${gap}` : gap, at: s.generatedAt ?? s.exportedAt ?? '', skills: skillsIn(`${gap} ${ans.text}`, known) });
    }
  }
  for (const d of debriefs) {
    // What the user said they'd prepare is a plan, not a fact; what they were asked and answered is.
    lines(d.asked).forEach((q, i) => out.push({ id: `d-${d.appId}-${i}`, text: q, source: 'interview', origin: d.company, at: d.at, skills: skillsIn(q, known) }));
  }
  return out.filter((f) => isFact(f.text));
}

/** Facts that back a skill or a requirement: the first place to look before asking the user again. */
export const factsFor = (facts: Fact[], skill: string) =>
  facts.filter((f) => f.source !== 'interview' && (f.skills.some((s) => s.toLowerCase() === skill.toLowerCase()) || skillsIn(f.text, [skill]).length > 0));
