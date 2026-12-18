import type { Resume } from '@/shared/model/types';
import type { Proofs } from './skillProof';

export type HonestyKind = 'number' | 'verb' | 'role' | 'buzz' | 'skill' | 'vague' | 'unchecked';
export interface HonestyHit {
  word: string;
  kind: HonestyKind;
  where?: string;
}
export interface HonestyFinding {
  line: string;
  hits: HonestyHit[];
}

const RULES: Array<[HonestyKind, RegExp]> = [
  ['number', /(\d+(?:[.,]\d+)?\s?(?:%|процент\p{L}*|раз\p{L}*|x\b|×|млн|тыс\p{L}*|₽|руб\p{L}*))/iu],
  ['role', /(руководител\p{L}*|тимлид\p{L}*|ведущ\p{L}+|старш\p{L}+|senior|lead|head of)/iu],
  [
    'verb',
    /(руководил\p{L}*|возглав\p{L}*|внедрил\p{L}*|запустил\p{L}*|создал\p{L}* с нуля|отвечал\p{L}* за|увеличил\p{L}*|ускорил\p{L}*|сократил\p{L}*|оптимизировал\p{L}*|led|managed|launched|increased)/iu,
  ],
  [
    'buzz',
    /(стрессоустойчив\p{L}*|коммуникабельн\p{L}*|ответственн\p{L}*|обучаем\p{L}*|командн\p{L}* игрок\p{L}*|многозадачн\p{L}*|целеустремл\p{L}*|team player)/iu,
  ],
];

const ALIASES: string[][] = [
  ['javascript', 'js'],
  ['typescript', 'ts'],
  ['postgresql', 'postgres'],
  ['golang', 'go'],
  ['kubernetes', 'k8s'],
  ['machine learning', 'ml', 'машинное обучение'],
  ['power bi', 'powerbi'],
  ['google sheets', 'гугл таблиц'],
  ['excel', 'эксель'],
];
function spellings(skill: string): string[] {
  const inner = skill.match(/\(([^)]+)\)/)?.[1].split(/[,/]/) ?? [];
  if (inner.length > 0) {
    return [...new Set([skill.replace(/\([^)]*\)/, ''), ...inner].flatMap(spellings))];
  }
  const s = skill.trim().toLowerCase();
  const bare = s.replace(/\.?js$/, '');
  const one = /[a-z]{3,}s$/.test(bare) ? bare.slice(0, -1) : bare;
  const out = new Set([s, bare, one]);
  for (const group of ALIASES) {
    if (group.includes(s) || group.includes(bare)) {
      for (const g of group) {
        out.add(g);
      }
    }
  }
  return [...out].filter((x) => x.length > 0);
}
const esc = (s: string) => s.replaceAll(/[.*+?^${}()|[\]\\]/g, String.raw`\$&`);
const mentions = (text: string, skill: string) =>
  spellings(skill).some((w) =>
    new RegExp(`(?<![\\p{L}\\p{N}])${esc(w)}s?(?![\\p{L}\\p{N}])`, 'iu').test(text),
  );

const IMPLIED: Array<[RegExp, RegExp]> = [
  [
    /^(html5?|css3?)$/i,
    /front-?end|фронтенд|web|веб|сайт|лендинг|вёрст|верст|интерфейс|\bui\b|react|vue|angular|svelte|next\.?js|nuxt/iu,
  ],
  [
    /^(javascript|js|es6)$/i,
    /typescript|react|vue|angular|svelte|node\.?js|next\.?js|nuxt|front-?end|фронтенд/iu,
  ],
  [/^git$/i, /разраб|develop|engineer|программ|\bci\b|pull request|код/iu],
];
const implied = (text: string, skill: string) =>
  IMPLIED.some(([s, by]) => s.test(skill.trim()) && by.test(text));

export function proofLines(
  r: Pick<Resume, 'role' | 'summary' | 'experience' | 'projects'>,
): string[] {
  return [
    r.role,
    r.summary ?? '',
    ...r.experience.flatMap((x) => [`${x.role}, ${x.company}`, x.about ?? '', ...x.bullets]),
    ...(r.projects ?? []).flatMap((p) => [
      [p.title, p.role, p.text].filter(Boolean).join('. '),
      ...p.bullets,
    ]),
  ]
    .map((l) => l.trim())
    .filter(Boolean);
}

export function unnamed(lines: string[], skills: string[]): string[] {
  const text = lines.join('\n');
  return skills.filter((s) => s.trim() && !mentions(text, s) && !implied(text, s));
}

export function checkHonesty(
  lines: string[],
  skills: string[] = [],
  context: string[] = [],
  proofs?: Proofs | 'pending',
): HonestyFinding[] {
  const clean = lines.map((l) => l.trim()).filter(Boolean);
  const out: HonestyFinding[] = [];
  for (const line of clean) {
    const hits = RULES.flatMap(([kind, re]) =>
      [...line.matchAll(new RegExp(re.source, 'giu'))].map((m) => ({ word: m[1], kind })),
    );
    if (hits.length > 0) {
      out.push({ line, hits });
    }
  }
  for (const s of unnamed([...clean, ...context], skills)) {
    if (proofs === 'pending') {
      continue;
    }
    if (!proofs) {
      out.push({ line: s, hits: [{ word: s, kind: 'unchecked' }] });
      continue;
    }
    const p = proofs[s];
    if (!p || p.status === 'shown') {
      continue;
    }
    out.push({
      line: s,
      hits: [
        p.status === 'vague'
          ? { word: s, kind: 'vague', where: p.line }
          : { word: s, kind: 'skill' },
      ],
    });
  }
  return out;
}

export function checkText(text: string): HonestyFinding[] {
  const lines = text.split(/\n+/);
  const skillsLine = lines.find((l) => /^\s*(ключевые\s+)?навыки|^\s*skills/i.test(l));
  const skills = skillsLine
    ? skillsLine
        .replace(/^[^:]*:/, '')
        .split(/[,;]/)
        .map((s) => s.trim())
        .filter(Boolean)
    : [];
  return checkHonesty(
    lines.filter((l) => l !== skillsLine),
    skills,
  );
}
