import type { Resume, Vacancy } from '@/shared/model/types';
import { checkHonesty } from '@/features/resumes/model/honesty';
import { lines } from './debrief';
import type { Debrief } from './debrief';

export type QuestionWhy = 'req' | 'resume' | 'past';
export interface PrepQuestion {
  text: string;
  why: QuestionWhy;
  source?: string;
}

export function interviewQuestions(
  v: Vacancy | undefined,
  r: Resume | undefined,
  past: Debrief[],
  { appId, limit = 8 }: { appId: string; limit?: number },
): PrepQuestion[] {
  const out: PrepQuestion[] = [];
  for (const m of v?.matched.slice(0, 3) ?? []) {
    out.push({ text: m, why: 'req' });
  }
  if (r) {
    const found = checkHonesty(
      r.experience.flatMap((x) => x.bullets),
      [],
    );
    for (const x of found
      .filter((f) => f.hits.some((h) => h.kind === 'number' || h.kind === 'verb'))
      .slice(0, 3)) {
      out.push({ text: x.line, why: 'resume' });
    }
  }
  for (const d of past.filter((x) => x.appId !== appId)) {
    for (const s of lines(d.stuck).slice(0, 2)) {
      out.push({ text: s, why: 'past', source: d.company });
    }
  }
  return out.slice(0, limit);
}

export type CallTopic = 'salary' | 'format' | 'start' | 'why';
export const CALL_TOPICS: CallTopic[] = ['salary', 'format', 'start', 'why'];
