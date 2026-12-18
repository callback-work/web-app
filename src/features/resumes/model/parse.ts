import type { Degree, Education, Resume, ResumeExperience, ResumeProject } from '@/shared/model/types';
import { ask } from '@/features/models/model/llm';
import { educationLine } from './education';

/**
 * R-02: a resume from a file, a text or a story. Contacts are taken out here, in the browser, and never reach the model:
 * it gets the text without the name, email, phone and links, and puts the rest into Callback's structure.
 */
export interface Contacts { name?: string; email?: string; phone?: string; links: { label: string; url: string }[] }

const EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/;
const PHONE = /(?:\+\d{1,3}[\s-]?)?\(?\d{3}\)?[\s-]?\d{3}[\s-]?\d{2}[\s-]?\d{2}\b|(?:\+7|8)[\s(-]*\d{3}[\s)-]*\d{3}[\s-]*\d{2}[\s-]*\d{2}/;
const URL = /(?:https?:\/\/|www\.)[^\s,;)]+|\b(?:linkedin\.com\/in|github\.com|t\.me|vk\.com|hh\.ru\/resume|behance\.net|dribbble\.com)\/[^\s,;)]+/gi;
const ROLE_WORDS = /analyst|developer|engineer|manager|designer|junior|senior|middle|lead|intern|data|product|аналитик|разработчик|инженер|менеджер|дизайнер|стажёр|резюме|curriculum|vitae|resume/i;
const NAME = /^[А-ЯЁA-Z][а-яёa-z'-]+(?:\s+[А-ЯЁA-Z][а-яёa-z'-]+){1,2}$/;

const LABELS: [RegExp, string][] = [[/linkedin/i, 'LinkedIn'], [/github/i, 'GitHub'], [/t\.me/i, 'Telegram'], [/vk\.com/i, 'VK'], [/hh\.ru/i, 'hh.ru'], [/behance/i, 'Behance'], [/dribbble/i, 'Dribbble']];
const labelOf = (url: string) => LABELS.find(([re]) => re.test(url))?.[1] ?? url.replace(/^(https?:\/\/)?(www\.)?/, '').split('/')[0];

/** The name is the first short line that looks like one, before any heading. */
export function pullContacts(text: string): { contacts: Contacts; rest: string } {
  const lines = text.split('\n');
  const head = lines.slice(0, 6).map((l) => l.trim());
  const name = head.find((l) => NAME.test(l) && !ROLE_WORDS.test(l));
  const email = text.match(EMAIL)?.[0];
  const phoneRaw = text.match(PHONE)?.[0];
  const phone = phoneRaw && phoneRaw.replace(/\D/g, '').length >= 10 ? phoneRaw.trim() : undefined;
  const urls = [...new Set(text.match(URL) ?? [])].filter((u) => !EMAIL.test(u));
  const links = urls.map((u) => ({ label: labelOf(u), url: u.startsWith('http') ? u : `https://${u}` }));
  let rest = text;
  if (email) rest = rest.split(email).join('[почта]');
  if (phone) rest = rest.split(phone).join('[телефон]');
  urls.forEach((u) => { rest = rest.split(u).join('[ссылка]'); });
  return { contacts: { name, email, phone, links }, rest };
}

const ym = { type: 'string', description: 'ГГГГ-ММ; пусто, если не сказано' };
const SCHEMA = {
  type: 'object',
  properties: {
    role: { type: 'string', description: 'Желаемая или текущая должность' },
    city: { type: 'string' },
    summary: { type: 'string', description: 'Раздел «О себе», как в тексте; пусто, если нет' },
    experience: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          company: { type: 'string' }, role: { type: 'string' }, from: ym, to: { type: 'string', description: 'ГГГГ-ММ; пусто, если работает сейчас' },
          place: { type: 'string', description: 'Город или «Удалённо»; пусто, если нет' }, about: { type: 'string', description: 'Чем занимается компания, если сказано' },
          bullets: { type: 'array', items: { type: 'string' } },
        },
        required: ['company', 'role', 'from', 'to', 'place', 'about', 'bullets'],
      },
    },
    projects: {
      type: 'array',
      items: { type: 'object', properties: { title: { type: 'string' }, role: { type: 'string' }, period: { type: 'string' }, text: { type: 'string' }, bullets: { type: 'array', items: { type: 'string' } } }, required: ['title', 'role', 'period', 'text', 'bullets'] },
    },
    educations: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          place: { type: 'string' }, field: { type: 'string' },
          degree: { type: 'string', enum: ['', 'school', 'college', 'bachelor', 'specialist', 'master', 'phd', 'course'] },
          year: { type: ['number', 'null'], description: 'Год окончания' },
        },
        required: ['place', 'field', 'degree', 'year'],
      },
    },
    skills: { type: 'array', items: { type: 'string' }, description: 'Навыки и инструменты, каждый отдельно' },
    extra: { type: 'array', items: { type: 'object', properties: { label: { type: 'string' }, text: { type: 'string' } }, required: ['label', 'text'] }, description: 'Языки, награды, волонтёрство, интересы' },
    doubts: { type: 'array', items: { type: 'string' }, description: 'Что прочитано неуверенно: даты, должности, неясные места' },
  },
  // The order the model writes in: top of the resume first, so progress can be told from what has appeared.
  required: ['role', 'city', 'summary', 'experience', 'projects', 'educations', 'skills', 'extra', 'doubts'],
};

const RULES = `Не добавляй ничего, чего нет в тексте: ни навыков, ни цифр, ни обязанностей. Чего нет — оставь пустым.
Учебные проекты, хакатоны и open source — в projects, не в experience. Стажировка — это experience.
Даты всегда переводи в ГГГГ-ММ, даже неточные: «лето 2025» — from 2025-06, to 2025-08; «2024» — from 2024-01, to 2024-12; «с 2023 по наст. время» — from 2023-01, to пусто. Каждую такую догадку запиши в doubts: «Лето 2025 прочитали как июнь–август 2025». Пустое to значит «работает сейчас», ставь его только тогда.
Контакты в тексте заменены на [почта], [телефон], [ссылка], имя — на [имя]; не переноси их никуда.
Пиши на языке текста.`;
/**
 * Relative dates are put into years before the model reads the text: a small model doesn't do that arithmetic,
 * whatever it is told. Each replacement is a doubt the user sees on the review page.
 */
export function absoluteDates(text: string, now = new Date()): { text: string; doubts: string[] } {
  const y = now.getFullYear();
  // The last summer that has begun: in December it's this year's, in May the year before.
  const summer = now.getMonth() >= 5 ? y : y - 1;
  const rules: [RegExp, string][] = [
    [/(?:прошлым|этим|последним)\s+летом/gi, `летом ${summer}`],
    [/(?:прошлой|этой)\s+зимой/gi, `зимой ${now.getMonth() >= 11 ? y : y - 1}`],
    [/в\s+этом\s+году/gi, `в ${y} году`],
    [/в\s+прошлом\s+году/gi, `в ${y - 1} году`],
    [/в\s+позапрошлом\s+году/gi, `в ${y - 2} году`],
  ];
  const doubts: string[] = [];
  let out = text;
  for (const [re, abs] of rules) {
    out = out.replace(re, (m) => { doubts.push(`«${m}» прочитали как «${abs}»`); return abs; });
  }
  return { text: out, doubts };
}

const SYSTEM = {
  text: `Ты переносишь резюме в структуру. Сохраняй формулировки кандидата, не переписывай их.\n${RULES}`,
  story: `Кандидат рассказал о себе своими словами. Составь из рассказа резюме: пункты опыта коротко, с глаголом в прошедшем времени («Собирал отчёты в Power BI»).\n${RULES}`,
};
const upper = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

interface Parsed {
  role: string; city: string; summary: string; skills: string[];
  experience: { company: string; role: string; from: string; to: string; place: string; about: string; bullets: string[] }[];
  projects: { title: string; role: string; period: string; text: string; bullets: string[] }[];
  educations: { place: string; field: string; degree: string; year: number | null }[];
  extra: { label: string; text: string }[];
  doubts: string[];
}

const str = (s: unknown) => (typeof s === 'string' ? s.trim() : '');
const list = <T,>(a: unknown): T[] => (Array.isArray(a) ? a : []);
const day = (s: string) => (/^\d{4}-\d{2}$/.test(s) ? `${s}-01` : /^\d{4}$/.test(s) ? `${s}-01-01` : /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : '');
const DEGREES: Degree[] = ['school', 'college', 'bachelor', 'specialist', 'master', 'phd', 'course'];

/** Where the parse is: the file and contacts are local and quick, the rest is told by which part of the answer has appeared. */
export interface ParseProgress { step: 'read' | 'contacts' | 'experience' | 'more' | 'skills'; jobs: number }
const STAGES: [string, ParseProgress['step']][] = [['"experience"', 'experience'], ['"projects"', 'more'], ['"educations"', 'more'], ['"skills"', 'skills'], ['"extra"', 'skills'], ['"doubts"', 'skills']];
export function progressOf(soFar: string): ParseProgress {
  let step: ParseProgress['step'] = 'experience';
  let at = -1;
  for (const [key, s] of STAGES) {
    const i = soFar.lastIndexOf(key);
    if (i > at) { at = i; step = s; }
  }
  return { step, jobs: (soFar.match(/"company"/g) ?? []).length };
}

export async function parseResume(text: string, kind: 'text' | 'story', onProgress?: (p: ParseProgress) => void): Promise<Omit<Resume, 'id' | 'title' | 'fileName' | 'updatedAt' | 'main'>> {
  onProgress?.({ step: 'contacts', jobs: 0 });
  const { contacts, rest: cut } = pullContacts(text);
  const { text: rest, doubts: dated } = absoluteDates(cut);
  const { data: p } = await ask<Parsed>({
    task: 'analyze',
    system: SYSTEM[kind],
    prompt: rest.slice(0, 20_000),
    schema: SCHEMA,
    maxTokens: 6000,
    name: contacts.name,
    log: { kind: 'analyze' },
    onText: onProgress && ((soFar) => onProgress(progressOf(soFar))),
  });
  const experience: ResumeExperience[] = list<Parsed['experience'][number]>(p.experience)
    .filter((e) => str(e?.company) || str(e?.role))
    .map((e) => ({
      company: str(e.company), role: upper(str(e.role)), from: day(str(e.from)), ...(day(str(e.to)) ? { to: day(str(e.to)) } : {}),
      ...(str(e.place) ? { place: str(e.place) } : {}), ...(str(e.about) ? { about: str(e.about) } : {}),
      bullets: list<string>(e.bullets).map(str).filter(Boolean),
    }));
  const projects: ResumeProject[] = list<Parsed['projects'][number]>(p.projects).filter((x) => str(x?.title)).map((x) => ({
    title: str(x.title), ...(str(x.role) ? { role: str(x.role) } : {}), ...(str(x.period) ? { period: str(x.period) } : {}),
    ...(str(x.text) ? { text: str(x.text) } : {}), bullets: list<string>(x.bullets).map(str).filter(Boolean),
  }));
  const educations: Education[] = list<Parsed['educations'][number]>(p.educations).filter((x) => str(x?.place)).map((x) => ({
    place: str(x.place), field: str(x.field), ...(DEGREES.includes(x.degree as Degree) ? { degree: x.degree as Degree } : {}),
    ...(typeof x.year === 'number' && x.year > 1950 ? { year: x.year } : {}),
  }));
  return {
    name: contacts.name ?? '',
    role: upper(str(p.role)),
    city: str(p.city),
    email: contacts.email ?? '',
    ...(contacts.phone ? { phone: contacts.phone } : {}),
    ...(contacts.links.length ? { links: contacts.links } : {}),
    ...(str(p.summary) ? { summary: str(p.summary) } : {}),
    experience,
    ...(projects.length ? { projects } : {}),
    ...(list(p.extra).length ? { extra: list<{ label: string; text: string }>(p.extra).filter((x) => str(x?.label) && str(x?.text)).map((x) => ({ label: str(x.label), text: str(x.text) })) } : {}),
    skills: [...new Set(list<string>(p.skills).map(str).filter(Boolean))],
    education: educationLine(educations),
    educations,
    doubts: [...dated, ...list<string>(p.doubts).map(str).filter(Boolean)],
  };
}
