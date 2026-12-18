import { db, nowIso, persist, uid } from '@/shared/api/db';
import { ApiError, mutate, query } from '@/shared/api/client';
import type { Application, Vacancy } from '@/shared/model/types';
import { analyzeText, coverage, quickAnalyze } from '../model/analyze';

const mainOf = () => db.resumes.find((r) => r.main) ?? db.resumes[0];
export const scoredKey = (r: { id: string; updatedAt: string }) => `${r.id}@${r.updatedAt}`;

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

export const vacanciesApi = {
  list: () => query(() => db.vacancies.filter((v) => !v.hidden), { empty: () => [] }),
  get: (id: string) => query(() => find(id)),

  /**
   * V-02: a job from its text. It is saved at once with the quick look, and the model's analysis follows (see analyze).
   * A link can't be read from the browser: job boards don't allow it, so the user is asked for the text or the extension.
   */
  add: (input: string) =>
    mutate(() => {
      const raw = input.trim();
      const isUrl = /^(https?:\/\/)?[\w.-]+\.[a-z]{2,}(\/\S*)?$/i.test(raw);
      if (isUrl) {
        const dup = db.vacancies.find((v) => v.url && raw.includes(v.url.replace(/^https?:\/\//, '')));
        if (dup) throw Object.assign(new ApiError('invalid', 'duplicate'), { id: dup.id });
        throw new ApiError('invalid', 'noText');
      }
      const looksLikeJob = raw.length > 80 && /(требован|обязанност|опыт|ищем|вакансия|задачи|requirement|responsib|experience)/i.test(raw);
      if (!looksLikeJob) throw new ApiError('invalid', 'notVacancy');
      const dup = db.vacancies.find((v) => v.text?.trim() === raw);
      if (dup) throw Object.assign(new ApiError('invalid', 'duplicate'), { id: dup.id });
      const firstLine = raw.split('\n').map((l) => l.trim()).find(Boolean) ?? '';
      const reqs = quickAnalyze(raw, mainOf());
      const v: Vacancy = {
        id: uid('v'), company: (raw.match(/компания[:\s]+([^\n,.]+)/i)?.[1] ?? '').trim(), title: firstLine.slice(0, 80),
        city: '', format: 'office', source: 'manual', quick: true, duties: [],
        savedAt: nowIso(), postedAt: nowIso(), saved: true, text: raw,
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
    if (!before.text) throw new ApiError('invalid', 'noText');
    const resume = mainOf();
    const p = await analyzeText(before.text, resume, before.company || undefined);
    // The data may have been read again while the model worked (another tab): the record is looked up anew.
    const v = find(id);
    Object.assign(v, {
      title: p.title || v.title,
      company: p.company || v.company,
      city: p.city || v.city,
      format: p.format === 'unknown' ? v.format : p.format,
      salaryFrom: p.salaryFrom ?? undefined,
      salaryTo: p.salaryTo ?? undefined,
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
