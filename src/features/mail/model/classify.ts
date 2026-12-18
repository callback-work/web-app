import type { AppStatus, Application } from '@/shared/model/types';
import { ask } from '@/features/models/model/llm';
import { routeFor } from '@/features/models/model/store';
import type { Letter } from './helper';
import { cleanLetter } from './clean';

export type Read = AppStatus | 'none';

export const SURE = 0.85;
const SHORT = 2000;
const LONG = 6000;

export interface Reading {
  company: string;
  role: string;
  status: Read;
  quote: string;
  confidence: number;
}

const BOARDS =
  /(^|\.)(hh\.ru|headhunter\.ru|hh\.kz|rabota\.by|career\.habr\.com|habr\.com|superjob\.ru|rabota\.ru|zarplata\.ru|avito\.ru|trudvsem\.ru|getmatch\.ru|geekjob\.ru|huntflow\.ru|potok\.io|e-staff\.ru|linkedin\.com|indeed\.com|greenhouse\.io|lever\.co|workable\.com|smartrecruiters\.com|myworkday\.com|ashbyhq\.com|teamtailor\.com)$/i;

const JOB_WORDS =
  /ваканси|отклик|резюме|собеседовани|интервью|оффер|тестов\S* задани|кандидат|рекрутер|стажировк|должност|работодател|application|interview|candidate|position|vacancy|recruit|job offer|assessment|take-home|your resume|your cv/i;

const NOISE =
  /подборк|рассылк|новые ваканси|ваканси[ия] для вас|похожие ваканси|job alert|jobs for you|recommended jobs|newsletter|unsubscribe from (these|job) alerts/i;

const RULES: Array<[RegExp, AppStatus]> = [
  [
    /предлагаем вам (позицию|должность|работу)|готовы сделать (вам )?(предложение|оффер)|job offer|pleased to offer|offer letter/i,
    'offer',
  ],
  [
    /к сожалению|не готовы (пригласить|продолжить|двигаться)|отказ|выбрали другого кандидата|позиция (уже )?закрыта|unfortunately|not (be )?moving forward|decided to (proceed|move forward) with other|position has been filled/i,
    'rejected',
  ],
  [
    /тестов\S* задани|домашн\S* задани|test (task|assignment)|take-home|coding challenge|assessment/i,
    'test_task',
  ],
  [
    /(ждём|ждем) вас .{0,40}(в|на) \d|встреча назначена|собеседование (назначено|состоится)|interview (is )?scheduled|calendar invite/i,
    'interview',
  ],
  [
    /приглаша\S* (вас )?на (собеседование|интервью|встречу)|выберите (удобное )?время|invite you (to|for) an? interview|schedule (an|a) (call|interview)/i,
    'invited',
  ],
  [
    /резюме (просмотрен|передан)|рассматрива\S* (ваше|вашу)|получили (ваш|вашу) (отклик|резюме|заявку)|reviewing your application|received your application|application (has been )?received/i,
    'viewed',
  ],
];

const domain = (address: string) => address.split('@')[1]?.toLowerCase() ?? '';
const lower = (s: string) => s.trim().toLowerCase();

export function isFromBoard(l: Letter) {
  return BOARDS.test(domain(l.from.address));
}

export function knownCompany(l: Letter, apps: Application[]): string | undefined {
  const hay = lower(`${l.from.name ?? ''} ${l.from.address} ${l.subject} ${l.text.slice(0, 3000)}`);
  const hit = apps
    .filter((a) => a.company.trim().length >= 3)
    .toSorted(
      (a, b) => Number(a.archived) - Number(b.archived) || b.company.length - a.company.length,
    )
    .find((a) => hay.includes(lower(a.company)));
  return hit?.company;
}

export function relevant(l: Letter, apps: Application[]): boolean {
  if (NOISE.test(l.subject)) {
    return false;
  }
  return (
    isFromBoard(l) ||
    JOB_WORDS.test(`${l.subject}\n${l.text.slice(0, 4000)}`) ||
    Boolean(knownCompany(l, apps))
  );
}

function sentenceWith(text: string, re: RegExp): string {
  const flat = text.replaceAll(/\s+/g, ' ');
  const sentences = flat.split(/(?<=[.!?])\s+/);
  return (sentences.find((s) => re.test(s)) ?? '').trim().slice(0, 300);
}

export function readByRules(l: Letter, apps: Application[]): Reading {
  const text = `${l.subject}. ${cleanLetter(l.text)}`;
  const hit = RULES.find(([re]) => re.test(text));
  const company = knownCompany(l, apps) ?? (isFromBoard(l) ? '' : (l.from.name ?? '').trim());
  if (!hit) {
    return { company, role: '', status: 'none', quote: '', confidence: 0 };
  }
  return {
    company,
    role: '',
    status: hit[1],
    quote: sentenceWith(text, hit[0]),
    confidence: knownCompany(l, apps) ? 0.7 : 0.5,
  };
}

const STATUSES: Read[] = [
  'viewed',
  'test_task',
  'invited',
  'interview',
  'offer',
  'rejected',
  'none',
];

const SCHEMA = {
  type: 'object',
  properties: {
    company: {
      type: 'string',
      description:
        'Работодатель, а не сервис рассылки или сайт вакансий; пустая строка, если не ясно',
    },
    role: { type: 'string', description: 'Должность из письма; пустая строка, если не названа' },
    status: { type: 'string', enum: STATUSES },
    quote: {
      type: 'string',
      description:
        'Одно предложение из письма дословно, по которому виден статус; пусто, если status=none',
    },
    confidence: { type: 'number', description: 'Уверенность от 0 до 1' },
  },
  required: ['company', 'role', 'status', 'quote', 'confidence'],
};

const SYSTEM = `Ты разбираешь письмо, которое пришло человеку, ищущему работу. Определи, что письмо говорит о его отклике на вакансию.
status:
viewed — работодатель получил или смотрит отклик, резюме передали дальше;
test_task — прислали тестовое задание;
invited — зовут на собеседование, нужно выбрать или подтвердить время;
interview — собеседование уже назначено на дату;
offer — предлагают работу;
rejected — отказ;
none — письмо не про конкретный отклик: подборка вакансий, рассылка, реклама, уведомление сервиса, код входа.
Компанию пиши так, как она названа в списке откликов, если это одна из них. Не придумывай того, чего нет в письме. Сомневаешься — снижай confidence.`;

const field = (v: unknown) =>
  (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean'
    ? String(v)
    : ''
  ).trim();

export const modelReady = () => routeFor('mail') !== null;

async function askModel(
  l: Letter,
  text: string,
  apps: Application[],
  name?: string,
): Promise<Reading> {
  const companies = [...new Set(apps.filter((a) => !a.archived).map((a) => a.company))].slice(
    0,
    60,
  );
  const { data } = await ask<Reading>({
    task: 'mail',
    system: SYSTEM,
    prompt: [
      companies.length > 0 ? `ОТКЛИКИ: ${companies.join('; ')}` : 'ОТКЛИКИ: пока нет',
      `ОТ: ${l.from.name ? `${l.from.name} <${l.from.address}>` : l.from.address}`,
      `ТЕМА: ${l.subject}`,
      ...(l.date ? [`ДАТА: ${l.date}`] : []),
      `\nПИСЬМО:\n${text}`,
    ].join('\n'),
    schema: SCHEMA,
    maxTokens: 400,
    name,
    log: { kind: 'mail', vars: { company: domain(l.from.address) } },
  });
  const status = STATUSES.includes(data.status) ? data.status : 'none';
  const confidence =
    typeof data.confidence === 'number' ? Math.min(1, Math.max(0, data.confidence)) : 0.5;
  return {
    company: field(data.company),
    role: field(data.role),
    status,
    quote: field(data.quote).slice(0, 300),
    confidence,
  };
}

export async function readByModel(l: Letter, apps: Application[], name?: string): Promise<Reading> {
  const text = cleanLetter(l.text);
  const first = await askModel(l, text.slice(0, SHORT), apps, name);
  if (text.length <= SHORT || (first.status !== 'none' && first.confidence >= SURE)) {
    return first;
  }
  return askModel(l, text.slice(0, LONG), apps, name);
}
