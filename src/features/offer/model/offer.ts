import { createStore, useStore } from '@/shared/lib/store';
import type { Application } from '@/shared/model/types';

/**
 * F-26: an offer read field by field, the money that reaches the user's account, a comparison by their own priorities,
 * and a script for the money talk. No market salary data: hh can't be scraped, so the anchors are the user's own numbers.
 */
export type OfferTerms = Partial<NonNullable<Application['offer']>>;
export type Contract = NonNullable<OfferTerms['contract']>;
export type Field = 'salary' | 'bonus' | 'probation' | 'vacation' | 'dms' | 'format' | 'contract' | 'start' | 'deadline';
export const FIELDS: Field[] = ['salary', 'bonus', 'format', 'contract', 'probation', 'vacation', 'dms', 'start', 'deadline'];

const num = (s: string) => Number(s.replace(/[\s ]/g, '').replace(',', '.'));
const money = (s: string) => { const n = num(s.replace(/[^\d,]/g, '')); return /тыс|k|к/i.test(s) ? n * 1000 : n; };
// JS \w and \b know only Latin letters, so Russian word endings and edges are spelled out as [а-яё].

/** Reads what an offer letter usually says. Anything not found stays empty and becomes a question to ask. */
export function parseOffer(text: string): OfferTerms {
  const t = text.replace(/ /g, ' ');
  const out: OfferTerms = { text };
  const sal = t.match(/(?:оклад|зарплат[а-яё]*|заработн[а-яё]* плат[а-яё]*|доход)[^0-9]{0,40}?(\d[\d\s]{2,}(?:[.,]\d+)?\s*(?:тыс\.?|k|к)?)/i);
  if (sal) {
    out.salary = money(sal[1]);
    const around = t.slice(Math.max(0, (sal.index ?? 0) - 40), (sal.index ?? 0) + sal[0].length + 60);
    out.gross = /на руки|чист|после (?:вычета|уплаты) налог|net/i.test(around) ? false : true;
  }
  const bonus = t.match(/(?:преми[а-яё]*|бонус[а-яё]*)[^.%\n]{0,60}?(\d{1,3})\s*%/i);
  if (bonus) out.bonus = num(bonus[1]) / 100;
  const prob = t.match(/испытательн[а-яё]* срок[а-яё]*[^0-9\n]{0,20}(\d{1,2})\s*(?:мес|month)/i);
  if (prob) out.probation = num(prob[1]);
  const vac = t.match(/(\d{2})\s*(?:календарн[а-яё]*\s*)?(?:дн[а-яё]*|день)\s*(?:ежегодн[а-яё]*\s*)?(?:оплачиваем[а-яё]*\s*)?отпуск|отпуск[а-яё]*[^0-9\n]{0,30}(\d{2})\s*(?:календарн[а-яё]*\s*)?дн/i);
  if (vac) out.vacation = num(vac[1] ?? vac[2]);
  if (/дмс|добровольн[а-яё]* медицинск/i.test(t)) out.dms = true;
  if (/удал[её]нн|remote/i.test(t)) out.format = 'remote';
  else if (/гибрид|hybrid/i.test(t)) out.format = 'hybrid';
  else if (/в офисе|офис(?![а-яё])|office/i.test(t)) out.format = 'office';
  if (/самозанят/i.test(t)) out.contract = 'self';
  else if (/(?<![а-яё])ип(?![а-яё])|индивидуальн[а-яё]* предприним/i.test(t)) out.contract = 'ip';
  else if (/гпх|гражданско-правов/i.test(t)) out.contract = 'gph';
  else if (/трудов[а-яё]* договор|по тк|трудовому кодексу/i.test(t)) out.contract = 'tk';
  const date = (re: RegExp) => {
    const m = t.match(re);
    if (!m) return undefined;
    const [d, mo, y] = [num(m[1]), num(m[2]), m[3] ? num(m[3].length === 2 ? `20${m[3]}` : m[3]) : new Date().getFullYear()];
    const dt = new Date(y, mo - 1, d, 12);
    return isNaN(dt.getTime()) ? undefined : dt.toISOString();
  };
  out.start = date(/(?:выход[а-яё]*|начал[а-яё]* работы|приступ[а-яё]*)[^0-9\n]{0,30}(\d{1,2})\.(\d{1,2})(?:\.(\d{2,4}))?/i);
  out.deadline = date(/(?:ответ[а-яё]*|решени[а-яё]*|подтверд[а-яё]*)[^0-9\n]{0,40}?до\s*(\d{1,2})\.(\d{1,2})(?:\.(\d{2,4}))?/i);
  return out;
}

/**
 * НДФЛ by the progressive scale in force since 2025: 13% up to 2.4 mln a year, then 15%, 18%, 20%, 22%.
 * The tax is counted on the year's total, so a high salary loses a little more in the last months; the average month is shown.
 */
const SCALE: [number, number][] = [[2_400_000, 0.13], [5_000_000, 0.15], [20_000_000, 0.18], [50_000_000, 0.2], [Infinity, 0.22]];
export function yearTax(income: number): number {
  let left = income, prev = 0, tax = 0;
  for (const [cap, rate] of SCALE) {
    const part = Math.min(left, cap - prev);
    if (part <= 0) break;
    tax += part * rate; left -= part; prev = cap;
  }
  return tax;
}
/** Self-employed pay 6% on income from companies; ИП on the simplified scheme 6% plus fixed contributions, left out here. */
const FLAT: Partial<Record<Contract, number>> = { self: 0.06, ip: 0.06 };

export interface Net { month: number; year: number; bonusNet: number; taxRate: number; flat: boolean }
export function netOf(o: OfferTerms): Net | undefined {
  if (!o.salary) return undefined;
  const flat = o.contract ? FLAT[o.contract] : undefined;
  if (o.gross === false) {
    const year = o.salary * 12 + o.salary * 12 * (o.bonus ?? 0);
    return { month: o.salary, year, bonusNet: o.salary * 12 * (o.bonus ?? 0), taxRate: 0, flat: false };
  }
  const salaryYear = o.salary * 12;
  const bonusYear = salaryYear * (o.bonus ?? 0);
  const total = salaryYear + bonusYear;
  const tax = flat !== undefined ? total * flat : yearTax(total);
  const rate = total ? tax / total : 0;
  return { month: Math.round(o.salary * (1 - rate)), year: Math.round(total - tax), bonusNet: Math.round(bonusYear * (1 - rate)), taxRate: rate, flat: flat !== undefined };
}

/** The pay at the current job, for the comparison. Stays in this browser. */
interface Prefs { current?: number }
const store = createStore<Prefs>({}, 'offerPrefs');
export const useOfferPrefs = () => useStore(store, (s) => s);
export const setCurrent = (v: number | undefined) => store.set((s) => ({ ...s, current: v }));

/** What the offer leaves open or what deserves a second look. Each becomes a question to the employer. */
export type Ask = 'salary' | 'gross' | 'bonus' | 'probation' | 'longProbation' | 'contract' | 'notTk' | 'vacation' | 'shortVacation' | 'format' | 'start';
export function asksFor(o: OfferTerms): Ask[] {
  const out: Ask[] = [];
  if (!o.salary) out.push('salary');
  else if (o.gross === undefined) out.push('gross');
  if (o.bonus) out.push('bonus');
  if (o.probation === undefined) out.push('probation');
  // By the Labour Code probation is at most 3 months, 6 for managers and chief accountants.
  else if (o.probation > 3) out.push('longProbation');
  if (!o.contract) out.push('contract');
  else if (o.contract !== 'tk') out.push('notTk');
  if (o.vacation === undefined) { if (o.contract !== 'self' && o.contract !== 'gph') out.push('vacation'); }
  else if (o.vacation < 28) out.push('shortVacation');
  if (!o.format) out.push('format');
  if (!o.start) out.push('start');
  return out;
}

/**
 * The number to ask for in the money talk, from anchors the user owns: their own floor, the top of the job's range,
 * a better offer elsewhere. Rounded to 5 000. Undefined when the offer already beats every anchor: then ask for terms, not money.
 */
export type AskBasis = 'floor' | 'range' | 'other';
export function counterAsk(o: OfferTerms, anchors: { floor?: number; rangeTop?: number; otherBest?: number }): { sum: number; basis: AskBasis } | undefined {
  const s = o.salary;
  if (!s) return undefined;
  const round = (n: number) => Math.ceil(n / 5000) * 5000;
  if (anchors.floor && s < anchors.floor) return { sum: round(anchors.floor), basis: 'floor' };
  if (anchors.otherBest && s < anchors.otherBest) return { sum: round(anchors.otherBest), basis: 'other' };
  if (anchors.rangeTop && s < anchors.rangeTop) return { sum: round(Math.min(anchors.rangeTop, s * 1.15)), basis: 'range' };
  return undefined;
}
