import type { Resume, Vacancy } from '@/shared/model/types';
import { checkHonesty } from '@/features/resumes/model/honesty';
import { lines, type Debrief } from './debrief';

export type QuestionWhy = 'req' | 'resume' | 'past';
export interface PrepQuestion { text: string; why: QuestionWhy; source?: string }

/**
 * F-18: questions for this very interview, each with where it comes from.
 * The job's requirements that the resume covers (they will ask for a story), the resume lines that draw a question,
 * and what was hard at earlier interviews. Nothing is generated: every question points at a fact the user can check.
 */
export function interviewQuestions(v: Vacancy | undefined, r: Resume | undefined, past: Debrief[], appId: string, limit = 8): PrepQuestion[] {
  const out: PrepQuestion[] = [];
  for (const m of v?.matched.slice(0, 3) ?? []) out.push({ text: m, why: 'req' });
  if (r) {
    const found = checkHonesty(r.experience.flatMap((x) => x.bullets), []);
    for (const x of found.filter((f) => f.hits.some((h) => h.kind === 'number' || h.kind === 'verb')).slice(0, 3)) out.push({ text: x.line, why: 'resume' });
  }
  for (const d of past.filter((x) => x.appId !== appId)) {
    for (const s of lines(d.stuck).slice(0, 2)) out.push({ text: s, why: 'past', source: d.company });
  }
  return out.slice(0, limit);
}

/** What a recruiter asks on the first call, with the answer prepared from the search profile where there is one. */
export type CallTopic = 'salary' | 'format' | 'start' | 'why';
export const CALL_TOPICS: CallTopic[] = ['salary', 'format', 'start', 'why'];
