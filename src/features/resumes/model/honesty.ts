/**
 * F-24: what in a resume an interviewer will ask to back up. Nothing here judges the person: each finding is a line,
 * the words that draw the question, and what to have ready. Runs in the browser, the text goes nowhere.
 */
export type HonestyKind = 'number' | 'verb' | 'role' | 'buzz' | 'skill';
export interface HonestyHit { word: string; kind: HonestyKind }
/** One line, everything in it that draws a question. */
export interface HonestyFinding { line: string; hits: HonestyHit[] }

const RULES: [HonestyKind, RegExp][] = [
  ['number', /(\d+(?:[.,]\d+)?\s?(?:%|процент\p{L}*|раз\p{L}*|x\b|×|млн|тыс\p{L}*|₽|руб\p{L}*))/iu],
  ['role', /(руководител\p{L}*|тимлид\p{L}*|ведущ\p{L}+|старш\p{L}+|senior|lead|head of)/iu],
  ['verb', /(руководил\p{L}*|возглав\p{L}*|внедрил\p{L}*|запустил\p{L}*|создал\p{L}* с нуля|отвечал\p{L}* за|увеличил\p{L}*|ускорил\p{L}*|сократил\p{L}*|оптимизировал\p{L}*|led|managed|launched|increased)/iu],
  ['buzz', /(стрессоустойчив\p{L}*|коммуникабельн\p{L}*|ответственн\p{L}*|обучаем\p{L}*|командн\p{L}* игрок\p{L}*|многозадачн\p{L}*|целеустремл\p{L}*|team player)/iu],
];

/** Lines of experience, plus the skills list: a skill that no line uses is a claim without a story. */
export function checkHonesty(lines: string[], skills: string[] = []): HonestyFinding[] {
  const clean = lines.map((l) => l.trim()).filter(Boolean);
  const out: HonestyFinding[] = [];
  for (const line of clean) {
    const hits = RULES.flatMap(([kind, re]) => [...line.matchAll(new RegExp(re.source, 'giu'))].map((m) => ({ word: m[1], kind })));
    if (hits.length) out.push({ line, hits });
  }
  const text = clean.join(' ').toLowerCase();
  for (const s of skills) if (s.trim() && !text.includes(s.trim().toLowerCase())) out.push({ line: s, hits: [{ word: s, kind: 'skill' }] });
  return out;
}

/** A pasted resume: «Навыки: …» is read as the skills list, everything else as lines. */
export function checkText(text: string): HonestyFinding[] {
  const lines = text.split(/\n+/);
  const skillsLine = lines.find((l) => /^\s*(ключевые\s+)?навыки|^\s*skills/i.test(l));
  const skills = skillsLine ? skillsLine.replace(/^[^:]*:/, '').split(/[,;]/).map((s) => s.trim()).filter(Boolean) : [];
  return checkHonesty(lines.filter((l) => l !== skillsLine), skills);
}
