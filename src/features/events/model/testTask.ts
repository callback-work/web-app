import { createStore, useStore } from '@/shared/lib/store';

/**
 * F-21: help with a test task. Everything is read from the brief by rules, so the estimate is rough and says so:
 * the point is to see early that a task is bigger than an evening and to ask before doing it, not after.
 */
export type WorkKind = 'sql' | 'sheet' | 'dash' | 'slides' | 'code' | 'design' | 'research' | 'text' | 'other';
export interface TaskPart { text: string; kind: WorkKind; hours: number }
export type Size = 'evening' | 'day' | 'big';

const KINDS: [WorkKind, RegExp, number][] = [
  ['dash', /дашборд|dashboard|tableau|power ?bi|datalens|визуализ/i, 3],
  ['sql', /sql|запрос/i, 2],
  ['code', /код|скрипт|python|api|приложен|сервис|react|frontend|backend|репозитор/i, 4],
  ['design', /макет|прототип|figma|дизайн|интерфейс/i, 4],
  ['research', /исследован|анализ|гипотез|a\/b|метрик|юнит-эконом/i, 3],
  ['slides', /презентац|слайд/i, 2],
  ['sheet', /excel|таблиц|google sheets/i, 1.5],
  ['text', /текст|вывод|отчёт|отчет|письм|описан|резюме/i, 1],
];
/** Reading the brief, and the final check before sending. */
export const OVERHEAD = 1;

export function splitBrief(brief: string): string[] {
  return brief.split(/\n|;|,|\.\s|\s+и\s+(?=[а-яёa-z])/i).map((x) => x.replace(/^[\s\-–—•\d.)]+/, '').trim()).filter((x) => x.length > 3);
}

export function estimate(brief: string): { parts: TaskPart[]; hours: number; size: Size } {
  const parts = splitBrief(brief).map((raw) => {
    const [kind, , h] = KINDS.find(([, re]) => re.test(raw)) ?? ['other' as const, /./, 2];
    const short = /коротк|кратк|небольш|1-2|один|одн[ау]/i.test(raw);
    // Half hours: a finer number would promise a precision the rules don't have.
    const hours = Math.max(0.5, Math.round((short ? h / 2 : h) * 2) / 2);
    return { text: raw.charAt(0).toUpperCase() + raw.slice(1), kind, hours };
  });
  const hours = parts.reduce((s, p) => s + p.hours, OVERHEAD);
  return { parts, hours, size: hours <= 4 ? 'evening' : hours <= 8 ? 'day' : 'big' };
}

/** Free hours a day next to a job or a search: a test task is done in the evenings. */
export const HOURS_A_DAY = 3;
export const daysLeft = (due: string | undefined, now = new Date()) =>
  due ? Math.max(0, Math.ceil((new Date(due).getTime() - now.getTime()) / 86_400_000)) : undefined;

export type AskKey = 'format' | 'criteria' | 'data' | 'scope' | 'time';
/** What to ask the employer before starting. Format and criteria always; the rest when the brief or the dates call for it. */
export function questionsFor(brief: string, hours: number, left: number | undefined): AskKey[] {
  const out: AskKey[] = ['format', 'criteria'];
  if (/данн|база|баз[еуы]|выгрузк|датасет|dataset/i.test(brief) && !/приложен|во вложени|ссылк|прикреп/i.test(brief)) out.push('data');
  if (hours > 8) out.push('scope');
  if (left !== undefined && hours > Math.max(1, left - 1) * HOURS_A_DAY) out.push('time');
  return out;
}

export interface PlanDay { date?: Date; items: string[] }
/**
 * Parts spread over the days until the due date, one day kept as a buffer. Without a date, just the order.
 * Reading the brief goes first and sending goes last, so the plan reads as a list of things to do.
 */
export function planDays(parts: TaskPart[], due: string | undefined, labels: { read: string; check: string }, now = new Date()): PlanDay[] {
  const left = daysLeft(due, now);
  const steps = [{ text: labels.read, hours: 0.5 }, ...parts, { text: labels.check, hours: 0.5 }];
  if (left === undefined) return [{ items: steps.map((s) => s.text) }];
  const days = Math.max(1, left - 1);
  const total = steps.reduce((s, p) => s + p.hours, 0);
  const cap = Math.max(HOURS_A_DAY, total / days);
  const out: PlanDay[] = [];
  let used = cap;
  for (const s of steps) {
    if (used + s.hours > cap && out.length < days) {
      const date = new Date(now); date.setDate(now.getDate() + out.length);
      out.push({ date, items: [] }); used = 0;
    }
    out[out.length - 1].items.push(s.text); used += s.hours;
  }
  return out;
}

export type CheckKey = 'summary' | 'open' | 'own' | 'name' | 'early';
export const CHECKS: CheckKey[] = ['summary', 'open', 'own', 'name', 'early'];

/** Ticks of the pre-send check, per application. Kept so the list survives a reload in the middle of the work. */
const store = createStore<Record<string, string[]>>({}, 'testtask');
export const useTestChecks = (appId: string) => useStore(store, (s) => s[appId] ?? EMPTY);
export const setTestChecks = (appId: string, v: string[]) => store.set((s) => ({ ...s, [appId]: v }));
const EMPTY: string[] = [];
