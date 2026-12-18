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

// One tool, several spellings: «Vue.js» is backed by a line about Vue, «PostgreSQL» by one about Postgres.
const ALIASES: string[][] = [
  ['javascript', 'js'], ['typescript', 'ts'], ['postgresql', 'postgres'], ['golang', 'go'], ['kubernetes', 'k8s'],
  ['machine learning', 'ml', 'машинное обучение'], ['power bi', 'powerbi'], ['google sheets', 'гугл таблиц'], ['excel', 'эксель'],
];
/** Spellings of a skill to look for: as written, without «.js», and its known other names. */
function spellings(skill: string): string[] {
  const s = skill.trim().toLowerCase();
  const bare = s.replace(/\.?js$/, '');
  // «WebSockets» in the list, «WebSocket» in the line.
  const one = /[a-z]{3,}s$/.test(bare) ? bare.slice(0, -1) : bare;
  const out = new Set([s, bare, one]);
  for (const group of ALIASES) if (group.includes(s) || group.includes(bare)) group.forEach((g) => out.add(g));
  return [...out].filter((x) => x.length > 0);
}
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** As a word, not inside one: «Go» isn't found in «good», «R» isn't found anywhere a letter r is. */
const mentions = (text: string, skill: string) => spellings(skill).some((w) => new RegExp(`(?<![\\p{L}\\p{N}])${esc(w)}s?(?![\\p{L}\\p{N}])`, 'iu').test(text));

/**
 * Skills that come with the work and that nobody asks to back up: whoever built a web client wrote HTML and CSS.
 * Each is implied by the words that show such work.
 */
const IMPLIED: [RegExp, RegExp][] = [
  [/^(html5?|css3?)$/i, /front-?end|фронтенд|web|веб|сайт|лендинг|вёрст|верст|интерфейс|\bui\b|react|vue|angular|svelte|next\.?js|nuxt/iu],
  [/^(javascript|js|es6)$/i, /typescript|react|vue|angular|svelte|node\.?js|next\.?js|nuxt|front-?end|фронтенд/iu],
  [/^git$/i, /разраб|develop|engineer|программ|\bci\b|pull request|код/iu],
];
const implied = (text: string, skill: string) => IMPLIED.some(([s, by]) => s.test(skill.trim()) && by.test(text));

/**
 * Lines of experience, plus the skills list: a skill that no line uses is a claim without a story.
 * `context` (projects, «О себе», what the company does) can back a skill too, but draws no findings of its own.
 */
export function checkHonesty(lines: string[], skills: string[] = [], context: string[] = []): HonestyFinding[] {
  const clean = lines.map((l) => l.trim()).filter(Boolean);
  const out: HonestyFinding[] = [];
  for (const line of clean) {
    const hits = RULES.flatMap(([kind, re]) => [...line.matchAll(new RegExp(re.source, 'giu'))].map((m) => ({ word: m[1], kind })));
    if (hits.length) out.push({ line, hits });
  }
  const text = [...clean, ...context].join('\n');
  for (const s of skills) if (s.trim() && !mentions(text, s) && !implied(text, s)) out.push({ line: s, hits: [{ word: s, kind: 'skill' }] });
  return out;
}

/** A pasted resume: «Навыки: …» is read as the skills list, everything else as lines. */
export function checkText(text: string): HonestyFinding[] {
  const lines = text.split(/\n+/);
  const skillsLine = lines.find((l) => /^\s*(ключевые\s+)?навыки|^\s*skills/i.test(l));
  const skills = skillsLine ? skillsLine.replace(/^[^:]*:/, '').split(/[,;]/).map((s) => s.trim()).filter(Boolean) : [];
  return checkHonesty(lines.filter((l) => l !== skillsLine), skills);
}
