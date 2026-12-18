import type { Gap, Resume, Vacancy } from '@/shared/model/types';
import { ask } from '@/features/models/model/llm';

/**
 * V-02, F-08: what a job asks for and how the resume covers it.
 * The model reads the text and judges each requirement against the resume; the score is counted here,
 * by one rule for every model, so a weaker model can't inflate it.
 */
export type Have = 'yes' | 'partly' | 'no';
export interface Requirement { text: string; must: boolean; have: Have; evidence?: string }

export interface Parsed {
  title: string;
  company: string;
  city: string;
  format: Vacancy['format'] | 'unknown';
  salaryFrom: number | null;
  salaryTo: number | null;
  duties: string[];
  requirements: Requirement[];
}

const SCHEMA = {
  type: 'object',
  properties: {
    title: { type: 'string', description: 'Название должности как в вакансии' },
    company: { type: 'string', description: 'Компания; пустая строка, если не названа' },
    city: { type: 'string', description: 'Город; пустая строка, если не назван' },
    format: { type: 'string', enum: ['office', 'hybrid', 'remote', 'unknown'] },
    salaryFrom: { type: ['number', 'null'], description: 'Зарплата от, в месяц, числом' },
    salaryTo: { type: ['number', 'null'], description: 'Зарплата до, в месяц, числом' },
    duties: { type: 'array', items: { type: 'string' }, description: 'Обязанности, каждая коротко' },
    requirements: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          text: { type: 'string', description: 'Требование в 1–5 словах: «SQL», «Опыт A/B-тестов»' },
          must: { type: 'boolean', description: 'false, если «будет плюсом», «желательно», «nice to have»' },
          have: { type: 'string', enum: ['yes', 'partly', 'no'] },
          evidence: { type: 'string', description: 'Где это видно в резюме, до 12 слов; пусто, если нет' },
        },
        required: ['text', 'must', 'have', 'evidence'],
      },
    },
  },
  required: ['title', 'company', 'city', 'format', 'salaryFrom', 'salaryTo', 'duties', 'requirements'],
};

const SYSTEM = `Ты помогаешь кандидату решить, откликаться ли на вакансию. Тебе дают текст вакансии и резюме кандидата.
1. Извлеки из вакансии должность, компанию, город, формат работы, зарплату и обязанности. Чего нет в тексте — оставь пустым, не придумывай.
2. Выпиши все требования к кандидату: навыки, инструменты, опыт, образование, языки. Обязательно включи и желательные — из разделов вроде «Будет плюсом», «Желательно», «Nice to have» — с must=false. Каждое требование коротко, без повторов. Не считай требованиями условия работы и бонусы.
3. Для каждого требования сравни с резюме:
   yes — в резюме это прямо есть (навык, инструмент или опыт названы или явно следуют из описанного);
   partly — есть близкое или меньше требуемого (другой инструмент того же класса, меньше лет опыта, учебный проект вместо работы);
   no — в резюме этого нет.
   Образование: вуз в резюме — это высшее образование; IT, Computer Science, инженерные и физико-математические направления — техническое. Если год окончания не позже текущего, образование получено: yes. partly — только если учёба ещё идёт или направление из другой области.
   Не засчитывай то, чего в резюме нет. Сомневаешься между yes и partly — ставь partly.
Пиши на языке вакансии.`;

export function resumeText(r?: Resume): string {
  if (!r) return 'Резюме нет.';
  const parts = [
    `Должность: ${r.role}`,
    r.summary && `О себе: ${r.summary}`,
    r.skills.length && `Навыки: ${r.skills.join(', ')}`,
    ...r.experience.map((e) => `Опыт: ${e.role}, ${e.company} (${e.from} – ${e.to ?? 'сейчас'}). ${e.bullets.join('; ')}`),
    ...(r.projects ?? []).map((p) => `Проект: ${p.title}${p.role ? `, ${p.role}` : ''}. ${[p.text, ...p.bullets].filter(Boolean).join('; ')}`),
    r.education && `Образование: ${r.education}`,
    ...(r.extra ?? []).map((x) => `${x.label}: ${x.text}`),
  ];
  return parts.filter(Boolean).join('\n');
}

export async function analyzeText(text: string, r: Resume | undefined, company?: string): Promise<Parsed> {
  const { data } = await ask<Parsed>({
    task: 'analyze',
    system: SYSTEM,
    prompt: `ВАКАНСИЯ:\n${text.trim().slice(0, 12_000)}\n\nРЕЗЮМЕ КАНДИДАТА:\n${resumeText(r)}`,
    schema: SCHEMA,
    maxTokens: 2500,
    name: r?.name,
    log: { kind: 'analyze', vars: company ? { company } : undefined },
  });
  return clean(data, !!r);
}

/** Models leave blanks, repeats and odd values; what reaches the data is tidy. */
function clean(p: Parsed, hasResume: boolean): Parsed {
  const seen = new Set<string>();
  const requirements = (Array.isArray(p.requirements) ? p.requirements : [])
    .filter((x) => x && typeof x.text === 'string' && x.text.trim())
    // A small model sometimes repeats the section in the name: «ClickHouse (nice to have)».
    .map((x) => ({ text: x.text.trim().replace(/\s*\((?:nice to have|желательно|будет плюсом|плюсом|optional)\)$/i, ''), must: x.must !== false, have: hasResume && ['yes', 'partly', 'no'].includes(x.have) ? x.have : 'no' as Have, evidence: x.evidence?.trim() || undefined }))
    .filter((x) => !seen.has(x.text.toLowerCase()) && seen.add(x.text.toLowerCase()));
  const num = (n: unknown) => (typeof n === 'number' && n > 0 ? Math.round(n) : null);
  return {
    title: String(p.title ?? '').trim(),
    company: String(p.company ?? '').trim(),
    city: String(p.city ?? '').trim(),
    format: ['office', 'hybrid', 'remote'].includes(p.format) ? p.format : 'unknown',
    salaryFrom: num(p.salaryFrom),
    salaryTo: num(p.salaryTo),
    duties: (Array.isArray(p.duties) ? p.duties : []).map((d) => String(d).trim()).filter(Boolean),
    requirements,
  };
}

/** Must-haves weigh twice as much as nice-to-haves; «partly» counts half. No requirements found: no opinion, 50. */
export function scoreOf(reqs: Pick<Requirement, 'must' | 'have'>[]): number {
  if (!reqs.length) return 50;
  const weight = (r: Pick<Requirement, 'must'>) => (r.must ? 2 : 1);
  const got = reqs.reduce((s, r) => s + weight(r) * (r.have === 'yes' ? 1 : r.have === 'partly' ? 0.5 : 0), 0);
  return Math.round((got / reqs.reduce((s, r) => s + weight(r), 0)) * 100);
}

/** What the vacancy keeps: covered requirements as matched, the rest as gaps; a missing must-have is critical. */
export function coverage(reqs: Requirement[]): Pick<Vacancy, 'requirements' | 'matched' | 'gaps' | 'score' | 'evidence'> {
  return {
    requirements: reqs.map((r) => r.text),
    matched: reqs.filter((r) => r.have === 'yes').map((r) => r.text),
    gaps: reqs.filter((r) => r.have !== 'yes').map((r): Gap => ({ text: r.text, ...(r.must && r.have === 'no' ? { critical: true } : {}), ...(r.have === 'partly' ? { partly: true } : {}) })),
    score: scoreOf(reqs),
    evidence: Object.fromEntries(reqs.filter((r) => r.evidence && r.have !== 'no').map((r) => [r.text, r.evidence!])),
  };
}

// Without a model: requirements are the lines under «Требования», and a requirement counts if its words are in the resume.
const REQ_HEAD = /^(требовани|что мы ж[её]д|мы ж[её]д|ожида|наши ожидания|ты нам подх|ты нам подойд|вы нам подх|вы нам подойд|что (?:для нас )?важно|нам важно|что нужно|кого мы ищем|мы ищем|необходим|квалификаци|наш стек|стек|requirements|what we expect|what you|you have|you will need|must have|qualifications)/i;
/** «Ключевые навыки: React, TypeScript», «Навыки: Vue.js, Nuxt.js. Квалификация: Lead»: a list in one line, as hh and Habr write skills. */
const LIST_LINE = /^(?:ключевые навыки|навыки|стек|технологии|key skills|skills|tech stack)\s*:\s*(.+)$/i;
const listItems = (s: string) => (s.split(/\.\s/)[0] ?? '').split(/[,;]|\s·\s/).map((x) => x.trim()).filter((x) => x.length > 1 && x.length <= 40).slice(0, 12);
const NICE_HEAD = /^(будет плюсом|желательно|преимуществ|nice to have|bonus|plus)/i;
const HEAD = /^[^\s•\-–*·].{0,60}:?\s*$/;

/** V-02: the quick look, free and offline. Rough on purpose: the model replaces it. */
export function quickAnalyze(text: string, r?: Resume): Requirement[] {
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
  const out: Requirement[] = [];
  let mode: 'must' | 'nice' | null = null;
  for (const line of lines) {
    const bare = line.replace(/^[•\-–*·\d.)\s]+/, '').replace(/[;.]$/, '').trim();
    const inline = LIST_LINE.exec(bare);
    if (inline) { out.push(...listItems(inline[1] ?? '').map((text) => ({ text, must: false, have: 'no' as Have }))); continue; }
    if (REQ_HEAD.test(bare)) { mode = 'must'; continue; }
    if (NICE_HEAD.test(bare)) { mode = 'nice'; continue; }
    if (HEAD.test(line) && !/^[•\-–*·]/.test(line) && line.endsWith(':')) { mode = null; continue; }
    if (mode && bare.length > 1 && bare.length < 140) out.push({ text: bare, must: mode === 'must', have: 'no' });
  }
  // The labels («Опыт:», «Образование:») are not the candidate's words: «высшее образование» isn't half met by the label.
  const resume = resumeText(r).replaceAll(/^[^:\n]{1,30}:\s/gm, '').toLowerCase();
  // A requirement is covered when its main words (or a latin tool name) are in the resume.
  const words = (s: string) => (s.match(/[a-zа-яё0-9+#/]{3,}/gi) ?? []).map((w) => w.toLowerCase().slice(0, 6));
  const seen = new Set<string>();
  return out.filter((q) => !seen.has(q.text.toLowerCase()) && seen.add(q.text.toLowerCase())).slice(0, 20).map((q) => {
    const tools = q.text.match(/\b[A-Za-z][A-Za-z0-9+#./-]{1,}\b/g) ?? [];
    const toolHit = tools.length > 0 && tools.some((t) => resume.includes(t.toLowerCase()));
    const ws = words(q.text);
    const hit = ws.filter((w) => resume.includes(w)).length;
    const have: Have = toolHit || (ws.length && hit / ws.length >= 0.6) ? 'yes' : hit > 0 ? 'partly' : 'no';
    return { ...q, have: r ? have : 'no' };
  });
}
