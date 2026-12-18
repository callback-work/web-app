import { db, nowIso, persist, uid } from '@/shared/api/db';
import { ApiError, mutate, query } from '@/shared/api/client';
import type { Application, Vacancy } from '@/shared/model/types';

const find = (id: string) => {
  const v = db.vacancies.find((x) => x.id === id);
  if (!v) throw new ApiError('invalid', 'not found');
  return v;
};

const KNOWN = ['SQL', 'Python', 'pandas', 'Excel', 'Power BI', 'Tableau', 'A/B', 'статистик', 'ClickHouse', 'DAX', 'Amplitude', 'Figma'];

/** Quick score: keywords only, free and offline. The full analysis needs the model. */
function quickScore(text: string, skills: string[]) {
  const req = KNOWN.filter((k) => text.toLowerCase().includes(k.toLowerCase()));
  const have = req.filter((k) => skills.some((s) => s.toLowerCase().startsWith(k.toLowerCase().slice(0, 5))));
  return { req, have, score: req.length ? Math.round((have.length / req.length) * 100) : 50 };
}

/** F-42: a captured vacancy goes to the tracker at once with the status «Сохранено». «Я откликнулся» moves the same record to «Отправлен». */
function track(v: Vacancy) {
  const a: Application = {
    id: uid('app'), company: v.company, title: v.title, city: v.city, source: v.source, status: 'saved', archived: false,
    history: [{ status: 'saved', at: v.savedAt, source: 'manual' }], vacancyId: v.id,
  };
  db.applications.unshift(a);
}

/** «careers.ozon.ru» → «Ozon»: until the page is read, the company is named after the site. */
function companyFromHost(url: string) {
  const host = new URL(url).hostname.replace(/^(www|careers?|jobs?|hr|job|team|rabota)\./, '');
  const name = host.split('.').slice(-2)[0] ?? host;
  return name.charAt(0).toUpperCase() + name.slice(1);
}

export type AddError = 'noText' | 'notVacancy' | 'duplicate';

export const vacanciesApi = {
  list: () => query(() => db.vacancies.filter((v) => !v.hidden), { empty: () => [] }),
  get: (id: string) => query(() => find(id)),

  add: (input: string) =>
    mutate(() => {
      const raw = input.trim();
      const isUrl = /^(https?:\/\/)?[\w.-]+\.[a-z]{2,}(\/\S*)?$/i.test(raw);
      const skills = db.resumes.find((r) => r.main)?.skills ?? [];
      if (isUrl) {
        const dup = db.vacancies.find((v) => v.url && raw.includes(v.url.replace(/^https?:\/\//, '')));
        if (dup) throw Object.assign(new ApiError('invalid', 'duplicate'), { id: dup.id });
        const url = raw.startsWith('http') ? raw : `https://${raw}`;
        const board = /(^|\.)hh\.ru$|(^|\.)career\.habr\.com$/.test(new URL(url).hostname);
        // hh and Habr: only a vacancy page. A company site: any page, not just the home page.
        if (board ? !/hh\.ru\/vacancy\/\d+|career\.habr\.com\/vacancies\/\d+/.test(raw) : new URL(url).pathname.length < 2) throw new ApiError('invalid', 'noText');
        const v: Vacancy = {
          id: uid('v'), company: board ? 'Облачные системы' : companyFromHost(url), title: 'Junior Data Analyst', city: 'Москва', format: 'hybrid', salaryFrom: 85000,
          source: !board ? 'site' : raw.includes('habr') ? 'habr' : 'hh', url, score: 79, quick: false,
          matched: ['SQL', 'Python', 'Excel'], gaps: [{ text: 'A/B тесты' }, { text: 'Tableau' }],
          requirements: ['SQL', 'Python', 'Excel', 'A/B тесты', 'Tableau'], duties: ['Готовить отчёты', 'Считать метрики продукта'],
          savedAt: nowIso(), postedAt: nowIso(), saved: true,
        };
        db.vacancies.unshift(v);
        track(v);
        persist();
        return v;
      }
      const looksLikeJob = raw.length > 80 && /(требован|обязанност|опыт|ищем|вакансия|requirement|responsib|experience)/i.test(raw);
      if (!looksLikeJob) throw new ApiError('invalid', 'notVacancy');
      const firstLine = raw.split('\n').map((l) => l.trim()).find(Boolean) ?? 'Вакансия';
      const q = quickScore(raw, skills);
      const v: Vacancy = {
        id: uid('v'), company: (raw.match(/компания[:\s]+([^\n,.]+)/i)?.[1] ?? 'Компания из текста').trim(), title: firstLine.slice(0, 60),
        city: '', format: 'office', source: 'manual', score: q.score, quick: true, matched: q.have,
        gaps: q.req.filter((r) => !q.have.includes(r)).map((text) => ({ text })), requirements: q.req, duties: [],
        savedAt: nowIso(), postedAt: nowIso(), saved: true, text: raw,
      };
      db.vacancies.unshift(v);
      track(v);
      persist();
      return v;
    }),

  setSaved: (id: string, saved: boolean) => mutate(() => { const v = find(id); v.saved = saved; persist(); return v; }, { offlineOk: true }),
  setHidden: (id: string, hidden: boolean) => mutate(() => { const v = find(id); v.hidden = hidden; persist(); return v; }, { offlineOk: true }),
  link: (id: string, applicationId: string) => mutate(() => { const v = find(id); v.applicationId = applicationId; persist(); return v; }, { offlineOk: true }),
};
