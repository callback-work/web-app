import { createStore, useStore } from '@/shared/lib/store';
import type { Resume } from '@/shared/model/types';

/**
 * F-33: a resume for relocation. The same facts in another language, laid out the way the target country expects.
 * The translation is the model's job; each line stays editable, because the user signs what is written.
 */
export type Country = 'us' | 'uk' | 'de' | 'eu' | 'remote';
export type Lang = 'en' | 'de';
export type Level = 'none' | 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2';
export type Status = 'relocate' | 'visa' | 'permit';
export const COUNTRIES: Country[] = ['us', 'uk', 'de', 'eu', 'remote'];
export const LEVELS: Level[] = ['none', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

/** What each market expects. Sources: national CV guides and Europass; the rules a recruiter there would check first. */
export const FORMAT: Record<Country, { langs: Lang[]; pages: number; paper: 'A4' | 'Letter'; dates: 'month' | 'numeric'; summary: boolean; signature: boolean; levels: boolean }> = {
  us: { langs: ['en'], pages: 1, paper: 'Letter', dates: 'month', summary: true, signature: false, levels: false },
  uk: { langs: ['en'], pages: 2, paper: 'A4', dates: 'month', summary: true, signature: false, levels: false },
  de: { langs: ['de', 'en'], pages: 2, paper: 'A4', dates: 'numeric', summary: false, signature: true, levels: true },
  eu: { langs: ['en', 'de'], pages: 2, paper: 'A4', dates: 'month', summary: true, signature: false, levels: true },
  remote: { langs: ['en'], pages: 1, paper: 'A4', dates: 'month', summary: true, signature: false, levels: false },
};

/** Names the way a foreign passport spells them (ICAO Doc 9303, used in Russian passports since 2014). */
const ICAO: Record<string, string> = {
  а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'e', ж: 'zh', з: 'z', и: 'i', й: 'i', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p',
  р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'kh', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'shch', ъ: 'ie', ы: 'y', ь: '', э: 'e', ю: 'iu', я: 'ia',
};
export function translit(s: string): string {
  return [...s].map((ch) => {
    const low = ch.toLowerCase();
    const r = ICAO[low];
    if (r === undefined) return ch;
    return ch === low ? r : r.charAt(0).toUpperCase() + r.slice(1);
  }).join('');
}
const cyrillic = (s: string) => /[а-яё]/i.test(s);

/**
 * The model's translations of the sample resume, so the prototype shows the real result without a network call.
 * Lines it hasn't seen keep the original text and are marked for the user to translate.
 */
const KNOWN: Record<string, Record<Lang, string>> = {
  'Junior аналитик данных': { en: 'Junior Data Analyst', de: 'Junior Datenanalyst' },
  'Junior Product Analyst': { en: 'Junior Product Analyst', de: 'Junior Produktanalyst' },
  'Аналитик-стажёр': { en: 'Analyst Intern', de: 'Praktikant Datenanalyse' },
  'Аналитик': { en: 'Analyst', de: 'Analyst' },
  'Учебный проект': { en: 'University project', de: 'Studienprojekt' },
  'Писал запросы к базе': { en: 'Wrote SQL queries against the company database', de: 'SQL-Abfragen für die Unternehmensdatenbank geschrieben' },
  'Собирал еженедельные отчёты в Power BI для отдела закупок': { en: 'Built weekly Power BI reports for the procurement team', de: 'Wöchentliche Power-BI-Berichte für den Einkauf erstellt' },
  'Считал A/B тест для лендинга: 2 группы по 5 000 человек': { en: 'Analysed a landing page A/B test: 2 groups of 5,000 users', de: 'A/B-Test einer Landingpage ausgewertet: 2 Gruppen à 5.000 Nutzer' },
  'Считал воронку заказов': { en: 'Analysed the order funnel', de: 'Bestell-Funnel analysiert' },
  'Статистика': { en: 'Statistics', de: 'Statistik' },
  'НИУ ВШЭ, прикладная математика, 2026': { en: 'HSE University, BSc Applied Mathematics, 2026', de: 'HSE Universität, Angewandte Mathematik (B.Sc.), 2026' },
  'Москва': { en: 'Moscow, Russia', de: 'Moskau, Russland' },
  'Санкт-Петербург': { en: 'Saint Petersburg, Russia', de: 'Sankt Petersburg, Russland' },
};

export interface Line { key: string; source: string; text: string; /** No translation yet: the user writes it. */ todo: boolean; edited: boolean }

/** Every line of the resume that has words, with its translation, the user's edit winning. */
export function translate(r: Resume, lang: Lang, edits: Record<string, string>): Line[] {
  const out: Line[] = [];
  const add = (key: string, source: string, auto?: string) => {
    if (!source.trim()) return;
    const known = KNOWN[source]?.[lang] ?? auto ?? (cyrillic(source) ? undefined : source);
    const edit = edits[`${lang}:${key}`];
    out.push({ key, source, text: edit ?? known ?? source, todo: edit === undefined && known === undefined, edited: edit !== undefined });
  };
  add('role', r.role);
  add('city', r.city);
  r.experience.forEach((x, i) => {
    add(`exp${i}.role`, x.role);
    // Company names are names: spelled in Latin letters unless the model knows the brand.
    add(`exp${i}.company`, x.company, cyrillic(x.company) ? translit(x.company) : x.company);
    x.bullets.forEach((b, j) => add(`exp${i}.b${j}`, b));
  });
  r.skills.forEach((s, i) => add(`skill${i}`, s));
  add('education', r.education);
  return out;
}

interface Settings { country: Country; lang: Lang; levels: Partial<Record<'en' | 'de', Level>>; status: Status; edits: Record<string, string>; /** When the model translated into each language. */ done: Partial<Record<Lang, string>> }
const DEFAULTS: Settings = { country: 'eu', lang: 'en', levels: { en: 'B2' }, status: 'relocate', edits: {}, done: {} };
const store = createStore<Record<string, Settings>>({}, 'relocate');
export const useRelocate = (id: string): Settings => useStore(store, (s) => s[id]) ?? DEFAULTS;
export const setRelocate = (id: string, patch: Partial<Settings>) => store.set((s) => ({ ...s, [id]: { ...DEFAULTS, ...s[id], ...patch } }));
export const editLine = (id: string, lang: Lang, key: string, text: string | undefined) => store.set((s) => {
  const cur = { ...DEFAULTS, ...s[id] };
  const edits = { ...cur.edits };
  if (text === undefined) delete edits[`${lang}:${key}`]; else edits[`${lang}:${key}`] = text;
  return { ...s, [id]: { ...cur, edits } };
});

const MONTHS: Record<Lang, string[]> = {
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  de: ['Jan.', 'Feb.', 'März', 'Apr.', 'Mai', 'Juni', 'Juli', 'Aug.', 'Sept.', 'Okt.', 'Nov.', 'Dez.'],
};
/** «Jun 2025 – Aug 2025» in the US and UK, «06/2025 – 08/2025» in a German Lebenslauf. */
export function period(from: string, to: string | undefined, c: Country, lang: Lang): string {
  const one = (iso?: string) => {
    if (!iso) return lang === 'de' ? 'heute' : 'Present';
    const d = new Date(iso);
    return FORMAT[c].dates === 'numeric' ? `${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}` : `${MONTHS[lang][d.getMonth()]} ${d.getFullYear()}`;
  };
  return `${one(from)} – ${one(to)}`;
}

/** Lines of text a page holds, roughly: a heading takes two, a long bullet two. Enough to warn, not to typeset. */
export const pagesOf = (lines: number) => Math.max(1, Math.ceil(lines / 46));

/** The words of the document itself, in its language, whatever the app's language is. */
export const DOC: Record<Lang, {
  summary: string; experience: string; education: string; skills: string; additional: string; languages: string; native: string; russian: string; english: string; german: string;
  status: Record<Status, string>; summaryText: (role: string, skills: string) => string; cv: string; remote: (tz: string) => string;
}> = {
  en: {
    summary: 'Summary', experience: 'Professional experience', education: 'Education', skills: 'Skills', additional: 'Additional information', languages: 'Languages', native: 'Native',
    russian: 'Russian', english: 'English', german: 'German', cv: 'CV', remote: (tz) => `Remote, ${tz}`,
    status: { relocate: 'Open to relocation', visa: 'Requires visa sponsorship', permit: 'Holds a work permit' },
    summaryText: (role, skills) => `${role} with hands-on experience in ${skills}. Focused on turning data into decisions the team can act on.`,
  },
  de: {
    summary: 'Profil', experience: 'Berufserfahrung', education: 'Ausbildung', skills: 'Kenntnisse', additional: 'Weitere Angaben', languages: 'Sprachkenntnisse', native: 'Muttersprache',
    russian: 'Russisch', english: 'Englisch', german: 'Deutsch', cv: 'Lebenslauf', remote: (tz) => `Remote, ${tz}`,
    status: { relocate: 'Bereit zum Umzug', visa: 'Visum-Sponsoring erforderlich', permit: 'Arbeitserlaubnis vorhanden' },
    summaryText: (role, skills) => `${role} mit praktischer Erfahrung in ${skills}. Mache aus Daten Entscheidungen, mit denen das Team arbeiten kann.`,
  },
};
