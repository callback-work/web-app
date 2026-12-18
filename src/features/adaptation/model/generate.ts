import { logAdaptation } from '@/features/privacy/model/outbox';
import type { Resume, Vacancy } from '@/shared/model/types';
import { getSession, saveSession, type Dropped, type Edit, type IssueKind, type Session } from './store';

const SKILLS = ['SQL', 'Python', 'Excel', 'Power BI', 'Tableau', 'DAX', 'A/B', 'Git', 'Jira', 'Figma', 'R', 'Pandas'];
const ROLE = /(руководител\p{L}*|тимлид\p{L}*|ведущ\p{L}+|старш\p{L}+|senior|lead|head of)/giu;
const VERB = /(руководил\p{L}*|возглав\p{L}*|внедрил\p{L}*|запустил\p{L}*|создал\p{L}* с нуля|отвечал\p{L}* за|увеличил\p{L}*|ускорил\p{L}*|led|managed|launched|increased)/giu;

const has = (text: string, word: string) => text.toLowerCase().includes(word.toLowerCase());
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');

/**
 * F-01: the check that runs on every edit before it is shown, the same rule as FabricationError in the backend.
 * Numbers, dates, skills, positions and stronger verbs in the new text must already be in its sources.
 */
export function findMadeUp(after: string, sources: string, v: Vacancy): Dropped['issues'] {
  const issues: Dropped['issues'] = [];
  const add = (kind: IssueKind, word: string) => { if (!has(sources, word) && !issues.some((i) => i.word === word)) issues.push({ kind, word }); };
  for (const m of after.matchAll(/\d+(?:[.,]\d+)?\s?%?/g)) add(/^(19|20)\d\d$/.test(m[0]) ? 'date' : 'number', m[0].trim());
  for (const skill of new Set([...SKILLS, ...v.matched, ...v.gaps.map((g) => g.text)])) {
    if (new RegExp(`(^|[^\\p{L}])${escape(skill)}($|[^\\p{L}])`, 'iu').test(after)) add('skill', skill);
  }
  for (const m of after.matchAll(ROLE)) add('role', m[0]);
  for (const m of after.matchAll(VERB)) add('verb', m[0]);
  return issues;
}

/** Everything the resume says: an edit may move a fact from one part of it to another. */
const resumeText = (r: Resume) => [r.role, r.education, r.skills.join(', '), ...r.experience.flatMap((x) => [x.role, x.company, ...x.bullets])].join('\n');

/**
 * Mock of the generation step. The model proposes, the check disposes: an edit with a fact from nowhere
 * is thrown out, and the safe version of it is used if there is one.
 */
export function buildEdits(v: Vacancy, r: Resume, s: Session): { edits: Edit[]; dropped: Dropped[] } {
  const proposed: (Edit & { safe?: string })[] = [];
  const exp = r.experience[0];
  if (exp?.bullets[0]) {
    const sqlAnswer = Object.entries(s.answers).find(([q, a]) => /sql/i.test(q) && a.kind === 'yes');
    const reworded = exp.bullets[0].replace(/^Писал запросы/, 'Писал SQL-запросы');
    proposed.push(sqlAnswer && sqlAnswer[1].kind === 'yes'
      ? { id: 'e1', section: 'experience', before: exp.bullets[0], after: sqlAnswer[1].text, source: 'answer', sourceNote: sqlAnswer[0], state: 'pending' }
      // What a model typically does: a plausible number on top of the real fact.
      : { id: 'e1', section: 'experience', before: exp.bullets[0], after: `${reworded} и ускорил подготовку отчётов на 30%`, safe: reworded, source: 'resume', sourceNote: `${exp.role}, ${exp.company}`, state: 'pending' });
  }
  Object.entries(s.answers).forEach(([q, a], i) => {
    if (a.kind !== 'yes' || /sql/i.test(q)) return;
    proposed.push({ id: `a${i}`, section: 'experience', before: '', after: a.text, source: 'answer', sourceNote: q, state: 'pending' });
  });
  const ordered = [...r.skills].sort((x, y) => Number(v.matched.includes(y)) - Number(v.matched.includes(x)));
  if (ordered.join() !== r.skills.join()) {
    proposed.push({ id: 'sk', section: 'skills', before: r.skills.join(', '), after: ordered.join(', '), source: 'resume', sourceNote: r.title, state: 'pending' });
  }

  const edits: Edit[] = [];
  const dropped: Dropped[] = [];
  for (const { safe, ...e } of proposed) {
    const answer = s.answers[e.sourceNote];
    const sources = e.source === 'answer' && answer?.kind === 'yes' ? `${e.before}\n${answer.text}\n${e.sourceNote}` : `${e.before}\n${resumeText(r)}`;
    const issues = findMadeUp(e.after, sources, v);
    if (!issues.length) { edits.push(e); continue; }
    dropped.push({ after: e.after, issues });
    if (safe && safe !== e.before && !findMadeUp(safe, sources, v).length) edits.push({ ...e, after: safe });
  }
  return { edits, dropped };
}

/** F-02: which fact from the resume or the answers stands behind each requirement of the job. */
export type CoverLink = { req: string; fact?: string; where?: string; source: 'resume' | 'answer' | 'skills' | 'none' };

export function coverLinks(v: Vacancy, doc: Resume, s: Session): CoverLink[] {
  const matched = v.matched.map((req): CoverLink => {
    for (const x of doc.experience) {
      const bullet = x.bullets.find((b) => has(b, req));
      if (bullet) return { req, fact: bullet, where: `${x.role}, ${x.company}`, source: 'resume' };
    }
    const answer = Object.entries(s.answers).find(([q, a]) => has(q, req) && a.kind === 'yes');
    if (answer && answer[1].kind === 'yes') return { req, fact: answer[1].text, source: 'answer' };
    return { req, source: doc.skills.some((k) => has(k, req)) ? 'skills' : 'none' };
  });
  const gaps = v.gaps.map((g): CoverLink => {
    const a = s.answers[g.text];
    return a?.kind === 'yes' ? { req: g.text, fact: a.text, source: 'answer' } : { req: g.text, source: 'none' };
  });
  return [...matched, ...gaps];
}

/** «Другой вариант»: rephrase without adding facts. */
export function rephrase(e: Edit): Edit {
  const swaps: [RegExp, string][] = [[/^Писал/, 'Готовил'], [/^Готовил/, 'Писал'], [/^Считал/, 'Провёл расчёт:'], [/^Провёл расчёт:/, 'Считал']];
  let after = e.after;
  for (const [re, to] of swaps) if (re.test(after)) { after = after.replace(re, to); break; }
  return { ...e, after, state: 'pending' };
}

/** The resume as it will be exported: kept and pending edits applied, reverted ones not. */
export function applyEdits(r: Resume, edits: Edit[]) {
  const live = edits.filter((e) => e.state !== 'reverted');
  const exp = r.experience.map((x, i) => ({
    ...x,
    bullets: [
      ...x.bullets.map((b) => live.find((e) => e.section === 'experience' && e.before === b)?.after ?? b),
      ...(i === 0 ? live.filter((e) => e.section === 'experience' && !e.before).map((e) => e.after) : []),
    ],
  }));
  const skills = live.find((e) => e.section === 'skills')?.after.split(', ') ?? r.skills;
  return { ...r, experience: exp, skills };
}

/** F-07: a package for a fresh top job, ready before the user asks. Never overwrites one the user started. */
export function prepareAhead(v: Vacancy, r: Resume) {
  const s = getSession(v.id, r.id);
  if (s.generatedAt || Object.keys(s.answers).length) return;
  saveSession({ ...s, ...buildEdits(v, r, s), generatedAt: new Date().toISOString(), ahead: true });
  logAdaptation(v, r);
}
