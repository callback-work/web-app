import type { Resume, Vacancy } from '@/shared/model/types';
import { ask } from '@/features/models/model/llm';
import { resumeText as fullText } from '@/features/vacancies/model/analyze';
import type { Answer, Dropped, Edit, IssueKind, PackageTexts, Session } from './store';

const SKILLS = [
  'SQL',
  'Python',
  'Excel',
  'Power BI',
  'Tableau',
  'DAX',
  'A/B',
  'Git',
  'Jira',
  'Figma',
  'R',
  'Pandas',
];
const ROLE = /(руководител\p{L}*|тимлид\p{L}*|ведущ\p{L}+|старш\p{L}+|senior|lead|head of)/giu;
const VERB =
  /(руководил\p{L}*|возглав\p{L}*|внедрил\p{L}*|запустил\p{L}*|создал\p{L}* с нуля|отвечал\p{L}* за|увеличил\p{L}*|ускорил\p{L}*|led|managed|launched|increased)/giu;

const has = (text: string, word: string) => text.toLowerCase().includes(word.toLowerCase());
const escape = (s: string) => s.replaceAll(/[.*+?^${}()|[\]\\/]/g, String.raw`\$&`);

export function findMadeUp(rawAfter: string, rawSources: string, v: Vacancy): Dropped['issues'] {
  const after = joinDigits(rawAfter);
  const sources = joinDigits(rawSources);
  const issues: Dropped['issues'] = [];
  const add = (kind: IssueKind, word: string) => {
    if (!has(sources, word) && !issues.some((i) => i.word === word)) {
      issues.push({ kind, word });
    }
  };
  for (const m of after.matchAll(/\d+(?:[.,]\d+)?\s?%?/g)) {
    add(/^(19|20)\d\d$/.test(m[0]) ? 'date' : 'number', m[0].trim());
  }
  for (const skill of new Set([...SKILLS, ...v.matched, ...v.gaps.map((g) => g.text)])) {
    if (new RegExp(`(^|[^\\p{L}])${escape(skill)}($|[^\\p{L}])`, 'iu').test(after)) {
      add('skill', skill);
    }
  }
  for (const m of after.matchAll(ROLE)) {
    add('role', m[0]);
  }
  for (const m of after.matchAll(VERB)) {
    add('verb', m[0]);
  }
  return issues;
}

const joinDigits = (s: string) => s.replaceAll(/(\d)[\s\u00A0\u202F]+(?=\d{3}(?!\d))/g, '$1');

export function genderOf(r: Resume): 'm' | 'f' | null {
  let m = 0;
  let f = 0;
  for (const b of r.experience.flatMap((x) => x.bullets)) {
    const w = b.trim().split(/\s+/)[0]?.toLowerCase() ?? '';
    if (/^[а-яё]{3,}(ла|лась)$/.test(w)) {
      f += 1;
    } else if (/^[а-яё]{3,}(л|лся)$/.test(w)) {
      m += 1;
    }
  }
  return m > f ? 'm' : f > m ? 'f' : null;
}
const GENDER = {
  m: 'Резюме написано в мужском роде: во всех текстах от первого лица пиши «делал», «работал», «готов».',
  f: 'Резюме написано в женском роде: во всех текстах от первого лица пиши «делала», «работала», «готова».',
  none: 'Род кандидата неизвестен: строй фразы от первого лица без глаголов прошедшего времени и без «готов/готова».',
};

const sourcesOf = (r: Resume, s: Session) =>
  [fullText(r), ...yesAnswers(s).map(([q, a]) => `${q}: ${a.text}`)].join('\n');
const yesAnswers = (s: Session) =>
  Object.entries(s.answers).filter(
    (x): x is [string, Extract<Answer, { kind: 'yes' }>] => x[1].kind === 'yes',
  );

const SCHEMA = {
  type: 'object',
  properties: {
    edits: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          section: { type: 'string', enum: ['experience', 'summary'] },
          line: {
            type: 'integer',
            description: 'Номер строки опыта, которую переписываешь; 0 — новая строка или «О себе»',
          },
          job: { type: 'integer', description: 'Для новой строки: номер места работы; иначе 0' },
          answer: {
            type: 'integer',
            description: 'Номер ответа кандидата, из которого факт; 0, если из резюме',
          },
          after: { type: 'string', description: 'Новый текст строки' },
          tell: {
            type: 'string',
            description:
              'Как рассказать об этом на собеседовании: 1–2 предложения, обращение на «вы»',
          },
        },
        required: ['section', 'line', 'job', 'answer', 'after', 'tell'],
      },
    },
    skills: {
      type: 'array',
      items: { type: 'string' },
      description:
        'Навыки кандидата в новом порядке: сначала нужные в вакансии. Только из его списка',
    },
    cover: { type: 'string', description: 'Сопроводительное письмо' },
    message: { type: 'string', description: 'Сообщение рекрутеру в чат: 2–3 предложения' },
    about: { type: 'string', description: 'Раздел «О себе» для hh: 2–4 предложения' },
    qa: {
      type: 'array',
      items: {
        type: 'object',
        properties: { q: { type: 'string' }, a: { type: 'string' } },
        required: ['q', 'a'],
      },
      description: '2–3 вопроса, которые задаст работодатель, и ответы кандидата',
    },
  },
  required: ['edits', 'skills', 'cover', 'message', 'about', 'qa'],
};

const SYSTEM = `Ты помогаешь кандидату откликнуться на вакансию. Тебе дают вакансию, пронумерованные строки резюме и ответы кандидата о пробелах.
Главное правило: ни одного факта, которого нет в резюме или в ответах. Ни цифр, ни инструментов, ни должностей, ни результатов. Нельзя усиливать: «участвовал» не становится «руководил».
1. edits — правки резюме под вакансию, 2–6 штук:
   - перепиши строку опыта (line — её номер), чтобы стало видно то, что важно в вакансии: назови инструмент, если он есть в резюме; поставь главное вперёд; убери лишнее;
   - из ответа «да, было» сделай новую строку опыта (line 0, job — место работы, answer — номер ответа), теми же фактами, что в ответе;
   - можно переписать «О себе» (section summary, line 0), если оно есть.
   Не трогай строки, которым нечего добавить. Пиши в стиле резюме: глагол в прошедшем времени, без «я».
2. skills — те же навыки кандидата, сначала нужные в вакансии. Не добавляй новых.
3. cover — письмо от первого лица, 4–6 предложений: приветствие; почему эта вакансия; 2–3 факта из резюме под её требования; честно о главном пробеле, если он есть; предложение поговорить. Без канцелярита и без подписи.
4. message — коротко для чата с рекрутером. about — «О себе» для hh. qa — вопросы работодателя и ответы на фактах из резюме.
Пиши на языке резюме.`;

export interface Raw {
  edits: Array<{
    section: string;
    line: number;
    job: number;
    answer: number;
    after: string;
    tell: string;
  }>;
  skills: string[];
  cover: string;
  message: string;
  about: string;
  qa: Array<{ q: string; a: string }>;
}

export interface GenProgress {
  step: number;
  edits: number;
}
const STAGES: Array<[string, number]> = [
  ['"edits"', 1],
  ['"skills"', 1],
  ['"cover"', 2],
  ['"message"', 2],
  ['"about"', 3],
  ['"qa"', 3],
];
function progressOf(soFar: string): GenProgress {
  let step = 0;
  let at = -1;
  for (const [key, n] of STAGES) {
    const i = soFar.lastIndexOf(key);
    if (i > at) {
      at = i;
      step = n;
    }
  }
  return { step, edits: (soFar.match(/"after"/g) ?? []).length };
}

interface Line {
  job: number;
  text: string;
}
function linesOf(r: Resume): Line[] {
  return r.experience.flatMap((x, job) => x.bullets.map((text) => ({ job, text })));
}

function prompt(v: Vacancy, r: Resume, s: Session): string {
  const lines = linesOf(r);
  const jobs = r.experience.map(
    (x, i) =>
      `Место ${i + 1}: ${x.role}, ${x.company} (${x.from.slice(0, 7)} – ${x.to?.slice(0, 7) ?? 'сейчас'})\n${lines
        .map((l, n) => (l.job === i ? `  [${n + 1}] ${l.text}` : ''))
        .filter(Boolean)
        .join('\n')}`,
  );
  const answers = yesAnswers(s).map(([q, a], i) => `[${i + 1}] Был ли опыт: ${q}? — ${a.text}`);
  const no = Object.entries(s.answers)
    .filter(([, a]) => a.kind === 'no')
    .map(([q]) => q);
  return [
    `ВАКАНСИЯ: ${v.title}, ${v.company}`,
    v.text ? v.text.slice(0, 6000) : `Требования: ${v.requirements.join('; ')}`,
    `\nРЕЗЮМЕ: ${r.role}`,
    r.summary && `О себе: ${r.summary}`,
    ...jobs,
    ...(r.projects ?? []).map(
      (x) => `Проект: ${x.title}. ${[x.text, ...x.bullets].filter(Boolean).join('; ')}`,
    ),
    `Навыки: ${r.skills.join(', ')}`,
    r.education && `Образование: ${r.education}`,
    answers.length > 0 ? `\nОТВЕТЫ КАНДИДАТА:\n${answers.join('\n')}` : '\nОтветов о пробелах нет.',
    no.length > 0 ? `Опыта нет: ${no.join(', ')}. Не приписывай его.` : '',
  ]
    .filter(Boolean)
    .join('\n');
}

const NEGATION =
  /(^|[^\p{L}])(не|нет|без|пока|отсутств|освою|освоить|разберусь|изуча|not|no|never|haven|yet|lack|without|learning)/iu;
const sentences = (text: string) => text.match(/[^.!?\n]+[.!?]*\s*|\n+/g) ?? [text];

function cleanText(text: string, sources: string, v: Vacancy, dropped: Dropped[]): string {
  const kept: string[] = [];
  for (const part of sentences(text.trim())) {
    const issues = findMadeUp(part, sources, v).filter(
      (x) => x.kind !== 'skill' || !NEGATION.test(part),
    );
    if (issues.length > 0) {
      dropped.push({ after: part.trim(), issues });
    } else {
      kept.push(part);
    }
  }
  return kept
    .join('')
    .replaceAll(/[ \t]+\n/g, '\n')
    .trim();
}

const str = (x: unknown) => (typeof x === 'string' ? x.trim() : '');

const stems = (t: string) =>
  new Set((t.toLowerCase().match(/[\p{L}\d+#/]{3,}/gu) ?? []).map((w) => w.slice(0, 5)));
const same = (a: string, b: string) =>
  a
    .toLowerCase()
    .replaceAll('ё', 'е')
    .replaceAll(/[^\p{L}\d]+/gu, '') ===
  b
    .toLowerCase()
    .replaceAll('ё', 'е')
    .replaceAll(/[^\p{L}\d]+/gu, '');
const likeness = (a: string, b: string) => {
  const x = stems(a);
  const y = stems(b);
  if (x.size === 0) {
    return 0;
  }
  return [...x].filter((w) => y.has(w)).length / x.size;
};

export function settle(
  raw: Raw,
  v: Vacancy,
  r: Resume,
  s: Session,
): { edits: Edit[]; dropped: Dropped[]; texts: PackageTexts } {
  const lines = linesOf(r);
  const answers = yesAnswers(s);
  const sources = sourcesOf(r, s);
  const textSources = `${sources}\n${v.title}\n${v.company}`;
  const edits: Edit[] = [];
  const dropped: Dropped[] = [];
  const bare = !lines.some((l) => l.text.endsWith('.'));
  for (const [i, x] of (Array.isArray(raw?.edits) ? raw.edits : []).entries()) {
    const after =
      bare && x?.section !== 'summary' ? str(x?.after).replace(/\.$/, '') : str(x?.after);
    if (!after) {
      continue;
    }
    const answer = Number.isInteger(x.answer) && x.answer >= 1 ? answers[x.answer - 1] : undefined;
    const line = Number.isInteger(x.line) && x.line >= 1 ? lines[x.line - 1] : undefined;
    let e: Edit;
    if (x.section === 'summary') {
      if (!r.summary || same(after, r.summary)) {
        continue;
      }
      e = {
        id: `m${i}`,
        section: 'summary',
        before: r.summary,
        after,
        source: 'resume',
        sourceNote: 'О себе',
        state: 'pending',
      };
    } else if (line) {
      const best = lines.reduce(
        (top, l) => (likeness(l.text, after) > likeness(top.text, after) ? l : top),
        line,
      );
      if (likeness(best.text, after) < 0.34) {
        const issues = findMadeUp(after, sources, v);
        if (issues.length > 0) {
          dropped.push({ after, issues });
        }
        continue;
      }
      if (same(after, best.text) || edits.some((y) => y.before === best.text)) {
        continue;
      }
      const job = r.experience[best.job];
      e = answer
        ? {
            id: `m${i}`,
            section: 'experience',
            before: best.text,
            after,
            source: 'answer',
            sourceNote: answer[0],
            state: 'pending',
          }
        : {
            id: `m${i}`,
            section: 'experience',
            before: best.text,
            after,
            source: 'resume',
            sourceNote: `${job.role}, ${job.company}`,
            state: 'pending',
          };
    } else if (answer) {
      const job =
        Number.isInteger(x.job) && x.job >= 1 && x.job <= r.experience.length ? x.job - 1 : 0;
      e = {
        id: `m${i}`,
        section: 'experience',
        before: '',
        after,
        job,
        source: 'answer',
        sourceNote: answer[0],
        state: 'pending',
      };
    } else {
      continue;
    }
    const tell = str(x.tell);
    if (tell) {
      e.tell = tell;
    }
    const issues = findMadeUp(after, `${e.before}\n${sources}`, v);
    if (issues.length > 0) {
      dropped.push({ after, issues });
    } else {
      edits.push(e);
    }
  }
  const own = new Map(r.skills.map((k) => [k.toLowerCase(), k]));
  const ordered = [
    ...new Set(
      (Array.isArray(raw?.skills) ? raw.skills : [])
        .map((k) => own.get(str(k).toLowerCase()))
        .filter((k): k is string => Boolean(k)),
    ),
  ];
  const skills = [...ordered, ...r.skills.filter((k) => !ordered.includes(k))];
  if (skills.join(',') !== r.skills.join(',')) {
    edits.push({
      id: 'sk',
      section: 'skills',
      before: r.skills.join(', '),
      after: skills.join(', '),
      source: 'resume',
      sourceNote: r.title,
      state: 'pending',
    });
  }
  const qa = (Array.isArray(raw?.qa) ? raw.qa : [])
    .map((x) => ({ q: str(x?.q), a: cleanText(str(x?.a), textSources, v, dropped) }))
    .filter((x) => x.q && x.a);
  return {
    edits,
    dropped,
    texts: {
      cover: cleanText(str(raw?.cover), textSources, v, dropped),
      message: cleanText(str(raw?.message), textSources, v, dropped),
      about: cleanText(str(raw?.about), textSources, v, dropped),
      qa,
    },
  };
}

export async function generatePackage(
  v: Vacancy,
  r: Resume,
  s: Session,
  opts: { via?: string; signal?: AbortSignal; onProgress?: (p: GenProgress) => void } = {},
) {
  const { onProgress } = opts;
  const { data } = await ask<Raw>({
    task: 'adapt',
    system: `${SYSTEM}\n${GENDER[genderOf(r) ?? 'none']}`,
    prompt: prompt(v, r, s),
    schema: SCHEMA,
    maxTokens: 5000,
    name: r.name,
    log: { kind: 'adapt', vars: { company: v.company } },
    via: opts.via,
    signal: opts.signal,
    onText: onProgress && ((soFar) => onProgress(progressOf(soFar))),
  });
  opts.onProgress?.({ step: 4, edits: Array.isArray(data?.edits) ? data.edits.length : 0 });
  return settle(data, v, r, s);
}

export interface CoverLink {
  req: string;
  fact?: string;
  where?: string;
  source: 'resume' | 'answer' | 'skills' | 'none';
}

export function coverLinks(v: Vacancy, doc: Resume, s: Session): CoverLink[] {
  const matched = v.matched.map((req): CoverLink => {
    const seen = v.evidence?.[req];
    if (seen) {
      return { req, fact: seen, source: 'resume' };
    }
    for (const x of doc.experience) {
      const bullet = x.bullets.find((b) => has(b, req));
      if (bullet) {
        return { req, fact: bullet, where: `${x.role}, ${x.company}`, source: 'resume' };
      }
    }
    const answer = Object.entries(s.answers).find(([q, a]) => has(q, req) && a.kind === 'yes');
    if (answer && answer[1].kind === 'yes') {
      return { req, fact: answer[1].text, source: 'answer' };
    }
    return { req, source: doc.skills.some((k) => has(k, req)) ? 'skills' : 'none' };
  });
  const gaps = v.gaps.map((g): CoverLink => {
    const a = s.answers[g.text];
    return a?.kind === 'yes'
      ? { req: g.text, fact: a.text, source: 'answer' }
      : { req: g.text, source: 'none' };
  });
  return [...matched, ...gaps];
}

export async function rephrase(e: Edit, v: Vacancy, r: Resume, s: Session): Promise<Edit | null> {
  const sources = `${e.before}\n${sourcesOf(r, s)}`;
  const { data } = await ask<{ after: string }>({
    task: 'adapt',
    system: `Перепиши строку резюме иначе: другие слова и порядок, те же факты. Ничего не добавляй: ни цифр, ни инструментов, ни результатов. Начни с глагола в прошедшем времени, действительный залог, без «я»: «Собирал», а не «Собирались». Пиши на языке строки.\n${GENDER[genderOf(r) ?? 'none']}`,
    prompt: `Строка: ${e.after}${e.before ? `\nИсходная строка резюме: ${e.before}` : ''}\nВакансия: ${v.title}`,
    schema: { type: 'object', properties: { after: { type: 'string' } }, required: ['after'] },
    maxTokens: 400,
    name: r.name,
    log: { kind: 'adapt', vars: { company: v.company } },
  });
  const after = str(data?.after);
  if (!after || after === e.after || findMadeUp(after, sources, v).length > 0) {
    return null;
  }
  return { ...e, after, state: 'pending' };
}

export function applyEdits(r: Resume, edits: Edit[]) {
  const live = edits.filter((e) => e.state !== 'reverted');
  const exp = r.experience.map((x, i) => ({
    ...x,
    bullets: [
      ...x.bullets.map(
        (b) => live.find((e) => e.section === 'experience' && e.before === b)?.after ?? b,
      ),
      ...live
        .filter((e) => e.section === 'experience' && !e.before && (e.job ?? 0) === i)
        .map((e) => e.after),
    ],
  }));
  const skills = live.find((e) => e.section === 'skills')?.after.split(', ') ?? r.skills;
  const summary = live.find((e) => e.section === 'summary')?.after ?? r.summary;
  return { ...r, experience: exp, skills, ...(summary ? { summary } : {}) };
}
