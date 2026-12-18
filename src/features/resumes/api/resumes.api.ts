import { db, nowIso, persist, uid } from '@/shared/api/db';
import { ApiError, mutate, query } from '@/shared/api/client';
import type { Resume } from '@/shared/model/types';

const find = (id: string) => {
  const r = db.resumes.find((x) => x.id === id);
  if (!r) throw new ApiError('invalid', 'not found');
  return r;
};

export type ParseInput = { kind: 'file'; name: string; type: string; size: number; text?: string } | { kind: 'text'; text: string } | { kind: 'story'; text: string } | { kind: 'link'; url: string };

export const resumesApi = {
  list: () => query(() => db.resumes, { empty: () => [] }),
  get: (id: string) => query(() => find(id)),

  /** R-02: the parser. A scan without text fails, a file without experience comes back empty for R-03. */
  parse: (input: ParseInput) =>
    mutate(() => {
      if (input.kind === 'file') {
        if (input.size > 10 * 1024 * 1024) throw new ApiError('invalid', 'tooBig');
        if (/^image\//.test(input.type) || /scan|скан/i.test(input.name)) throw new ApiError('invalid', 'scan');
        if (!/\.(pdf|docx?|txt)$/i.test(input.name)) throw new ApiError('invalid', 'format');
      }
      // F-41: a public resume page on hh. Anything else, or a resume hidden from search, needs the extension.
      if (input.kind === 'link' && !/(^|\/\/|\.)hh\.ru\/resume\/[0-9a-f]{10,}/i.test(input.url)) throw new ApiError('invalid', 'notHh');
      const text = 'text' in input ? input.text ?? '' : '';
      const noExperience = (input.kind === 'text' || input.kind === 'story') && !/(опыт|стаж|работал|experience|intern|стажир)/i.test(text);
      const base = db.resumes.find((r) => r.main);
      const r: Resume = {
        id: uid('r'), title: input.kind === 'file' ? input.name.replace(/\.[^.]+$/, '') : input.kind === 'link' ? 'Резюме с hh' : 'Новое резюме',
        fileName: input.kind === 'file' ? input.name : input.kind === 'link' ? 'hh.ru' : 'Текст', updatedAt: nowIso(), main: !base,
        name: base?.name ?? 'Вячеслав Додонов', role: base?.role ?? 'Junior аналитик данных', city: base?.city ?? 'Москва', email: base?.email ?? 'v.dodonov@mail.ru',
        experience: noExperience ? [] : base?.experience ?? [{ company: 'Ритейл Медиа', role: 'Аналитик-стажёр', from: '2025-06-01', to: '2025-08-31', bullets: ['Писал запросы к базе'] }],
        skills: base?.skills ?? ['SQL', 'Excel'], education: base?.education ?? '', doubts: noExperience ? [] : ['Даты стажировки: «лето 2025» прочитали как с июня по август'],
      };
      db.resumes.push(r);
      persist();
      return r;
    }),

  update: (id: string, patch: Partial<Resume>) => mutate(() => { const r = find(id); Object.assign(r, patch, { updatedAt: nowIso() }); persist(); return r; }, { offlineOk: true }),
  copy: (id: string) => mutate(() => { const r = structuredClone(find(id)); r.id = uid('r'); r.title = `${r.title} (копия)`; r.main = false; db.resumes.push(r); persist(); return r; }, { offlineOk: true }),
  remove: (id: string) => mutate(() => { const i = db.resumes.findIndex((x) => x.id === id); const [r] = db.resumes.splice(i, 1); persist(); return r; }, { offlineOk: true }),
  restore: (r: Resume) => mutate(() => { db.resumes.push(r); persist(); return r; }, { offlineOk: true }),
};
