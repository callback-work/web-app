import { db, nowIso, persist, uid } from '@/shared/api/db';
import { ApiError, mutate, query } from '@/shared/api/client';
import type { Application, Resume, Source, Vacancy } from '@/shared/model/types';
import { analyzeText, coverage, quickAnalyze, resumeText } from '../model/analyze';

const mainOf = () => db.resumes.find((r) => r.main) ?? db.resumes[0];
/** The resume a score was counted against: which one and what it said. A new title or file name doesn't change it. */
export function scoredKey(r: Resume): string {
  let h = 5381;
  for (const ch of resumeText(r)) h = ((h << 5) + h + ch.charCodeAt(0)) | 0;
  return `${r.id}@${(h >>> 0).toString(36)}`;
}

/**
 * What there is to score a job by: its text, or, for a job saved without one, the requirements kept with it.
 * Empty when there's neither: such a job can't be scored at all.
 */
export const textOf = (v: Vacancy) => v.text ?? (requirementsOf(v).length ? `Требования:\n${requirementsOf(v).join('\n')}` : '');
/** Every requirement known for a job. Older records keep some only as matched or as gaps, not in the list itself. */
const requirementsOf = (v: Vacancy) => [...new Set([...v.requirements, ...v.matched, ...v.gaps.map((g) => g.text)])];

/**
 * F-08: every score is counted against the main resume as it is now. When the main resume changes (another one is
 * made main, or it is edited), the jobs scored against the old one get the quick look against the new one at once,
 * free and offline, and the model's reading when one is opened. Runs when jobs are read; writes only what changed.
 */
function rescore() {
  const r = mainOf();
  if (!r) return;
  const key = scoredKey(r);
  let changed = false;
  for (const v of db.vacancies) {
    // The requirements already found (by the model, if it read the job) are kept; only how the resume covers them changes.
    const known = requirementsOf(v);
    const text = known.length ? `Требования:\n${known.join('\n')}` : v.text ?? '';
    if (v.scoredWith === key || !text) continue;
    Object.assign(v, { quick: true, scoredWith: key, ...coverage(quickAnalyze(text, r)) });
    changed = true;
  }
  if (changed) persist();
}

const find = (id: string) => {
  const v = db.vacancies.find((x) => x.id === id);
  if (!v) throw new ApiError('invalid', 'not found');
  return v;
};

/** F-42: a captured vacancy goes to the tracker at once with the status «Сохранено». «Я откликнулся» moves the same record to «Отправлен». */
function track(v: Vacancy) {
  const a: Application = {
    id: uid('app'), company: v.company, title: v.title, city: v.city, source: v.source, status: 'saved', archived: false,
    history: [{ status: 'saved', at: v.savedAt, source: 'manual' }], vacancyId: v.id,
  };
  db.applications.unshift(a);
}

export type AddError = 'noText' | 'notVacancy' | 'duplicate';

const looksLikeJob = (text: string) => text.length > 80 && /(требован|обязанност|опыт|ищем|вакансия|задачи|requirement|responsib|experience)/i.test(text);

/** A job as the extension read it from its page (extension/lib/types.ts there). */
export interface Captured {
  source: Source; url: string; title: string; company: string; city?: string; format?: Vacancy['format'];
  salaryFrom?: number; salaryTo?: number; postedAt?: string; text: string; bySelection?: boolean;
}
const SOURCES: Source[] = ['hh', 'linkedin', 'indeed', 'habr', 'superjob', 'telegram', 'site', 'manual'];
/** The same job, whatever the protocol, «www.» or trailing slash. */
export const sameUrl = (u: string) => u.replace(/^https?:\/\/(www\.)?/i, '').replace(/\/+$/, '').toLowerCase();

export const vacanciesApi = {
  list: () => query(() => { rescore(); return db.vacancies.filter((v) => !v.hidden); }, { empty: () => [] }),
  get: (id: string) => query(() => { rescore(); return find(id); }),

  /**
   * V-02: a job from its text. It is saved at once with the quick look, and the model's analysis follows (see analyze).
   * A link can't be read from the browser: job boards don't allow it, so the user is asked for the text or the extension.
   */
  /**
   * F-42: a job sent from the extension, with the fields its page had. Saved like a pasted one: the quick look now,
   * the model when it's opened. The same link again gives the job already saved.
   */
  capture: (input: Captured) =>
    mutate(() => {
      const str = (x: unknown, max: number) => (typeof x === 'string' ? x.trim().slice(0, max) : '');
      const money = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) && x > 0 ? Math.round(x) : undefined);
      const url = str(input?.url, 2000);
      const text = str(input?.text, 30_000);
      const source = SOURCES.includes(input?.source) ? input.source : 'site';
      if (!/^https?:\/\//.test(url) || !text) throw new ApiError('invalid', 'noText');
      // A selection or a channel post may be anything: it has to read like a job. A job page says so itself.
      if ((input.bySelection || source === 'telegram') && !looksLikeJob(text)) throw new ApiError('invalid', 'notVacancy');
      const dup = input.bySelection ? db.vacancies.find((v) => v.text?.trim() === text) : db.vacancies.find((v) => v.url && sameUrl(v.url) === sameUrl(url));
      if (dup) return { v: dup, existed: true };
      const posted = typeof input.postedAt === 'string' && !Number.isNaN(Date.parse(input.postedAt)) ? new Date(input.postedAt).toISOString() : nowIso();
      const main = mainOf();
      const v: Vacancy = {
        id: uid('v'), source, url, title: str(input.title, 140) || (text.split('\n')[0] ?? '').slice(0, 80), company: str(input.company, 120),
        city: str(input.city, 80), format: input.format && ['office', 'hybrid', 'remote'].includes(input.format) ? input.format : 'office',
        salaryFrom: money(input.salaryFrom), salaryTo: money(input.salaryTo),
        quick: true, duties: [], savedAt: nowIso(), postedAt: posted, saved: true, text,
        ...(main ? { scoredWith: scoredKey(main) } : {}),
        ...coverage(quickAnalyze(text, main)),
      };
      db.vacancies.unshift(v);
      track(v);
      persist();
      return { v, existed: false };
    }),

  add: (input: string) =>
    mutate(() => {
      const raw = input.trim();
      const isUrl = /^(https?:\/\/)?[\w.-]+\.[a-z]{2,}(\/\S*)?$/i.test(raw);
      if (isUrl) {
        const dup = db.vacancies.find((v) => v.url && raw.includes(v.url.replace(/^https?:\/\//, '')));
        if (dup) throw Object.assign(new ApiError('invalid', 'duplicate'), { id: dup.id });
        throw new ApiError('invalid', 'noText');
      }
      if (!looksLikeJob(raw)) throw new ApiError('invalid', 'notVacancy');
      const dup = db.vacancies.find((v) => v.text?.trim() === raw);
      if (dup) throw Object.assign(new ApiError('invalid', 'duplicate'), { id: dup.id });
      const firstLine = raw.split('\n').map((l) => l.trim()).find(Boolean) ?? '';
      const reqs = quickAnalyze(raw, mainOf());
      const v: Vacancy = {
        id: uid('v'), company: (raw.match(/компания[:\s]+([^\n,.]+)/i)?.[1] ?? '').trim(), title: firstLine.slice(0, 80),
        city: '', format: 'office', source: 'manual', quick: true, duties: [],
        savedAt: nowIso(), postedAt: nowIso(), saved: true, text: raw, ...(mainOf() ? { scoredWith: scoredKey(mainOf()!) } : {}),
        ...coverage(reqs),
      };
      db.vacancies.unshift(v);
      track(v);
      persist();
      return v;
    }),

  /** The model's analysis of a saved job: fields, requirements, and how the main resume covers them. */
  analyze: async (id: string) => {
    const before = find(id);
    const text = textOf(before);
    if (!text) throw new ApiError('invalid', 'noText');
    const resume = mainOf();
    const p = await analyzeText(text, resume, before.company || undefined);
    // The data may have been read again while the model worked (another tab): the record is looked up anew.
    const v = find(id);
    if (!v.text) {
      // Only the requirements were read: the job's fields stay as they were saved, the score is new.
      Object.assign(v, { quick: false, scoredWith: resume ? scoredKey(resume) : undefined, ...coverage(p.requirements) });
      persist();
      return structuredClone(v);
    }
    Object.assign(v, {
      title: p.title || v.title,
      company: p.company || v.company,
      city: p.city || v.city,
      format: p.format === 'unknown' ? v.format : p.format,
      // The extension may have brought the pay from the page itself: the model's reading of the text doesn't erase it.
      salaryFrom: p.salaryFrom ?? v.salaryFrom,
      salaryTo: p.salaryTo ?? v.salaryTo,
      duties: p.duties,
      quick: false,
      scoredWith: resume ? scoredKey(resume) : undefined,
      ...coverage(p.requirements),
    });
    // The tracker card was named from the first line; the model knows the real title and company.
    const app = db.applications.find((a) => a.vacancyId === v.id);
    if (app) Object.assign(app, { title: v.title, company: v.company || app.company, city: v.city || app.city });
    persist();
    return structuredClone(v);
  },

  setSaved: (id: string, saved: boolean) => mutate(() => { const v = find(id); v.saved = saved; persist(); return v; }, { offlineOk: true }),
  setHidden: (id: string, hidden: boolean) => mutate(() => { const v = find(id); v.hidden = hidden; persist(); return v; }, { offlineOk: true }),
  link: (id: string, applicationId: string) => mutate(() => { const v = find(id); v.applicationId = applicationId; persist(); return v; }, { offlineOk: true }),
};
