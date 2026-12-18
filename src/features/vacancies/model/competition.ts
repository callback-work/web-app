/**
 * F-23: how many resumes there are per open job, by job area and region. The real source is hh.index from hh's public
 * monthly reports; until there is a server to fetch it, these are demo numbers, and the card says so.
 */
export type Area = 'analytics' | 'product' | 'dev' | 'qa' | 'design' | 'marketing' | 'sales' | 'hr' | 'pm' | 'other';
export type Region = 'msk' | 'spb' | 'ru';
export type Level = 'low' | 'normal' | 'high' | 'veryHigh';

/** The date of the report the numbers are from. Updated once a month. */
export const REPORT_DATE = '2026-12-01';

const AREAS: [Area, RegExp][] = [
  ['product', /продукт|product/i],
  ['analytics', /аналит|analyst|analytics|data|bi\b|данн/i],
  ['qa', /тестиров|qa\b|quality/i],
  ['dev', /разработ|developer|engineer|программ|frontend|backend|devops/i],
  ['design', /дизайн|design|ux|ui\b/i],
  ['marketing', /маркет|marketing|smm|seo/i],
  ['sales', /продаж|sales|менеджер по работе с клиентами/i],
  ['hr', /hr|рекрут|recruit|подбор/i],
  ['pm', /проект|project|scrum|delivery/i],
];
const REGIONS: [Region, RegExp][] = [['msk', /москв|moscow/i], ['spb', /петербург|спб|petersburg/i]];

/** Resumes per job: [this month, last month]. Demo numbers shaped like hh's public reports. */
const INDEX: Record<Area, Record<Region, [number, number]>> = {
  analytics: { msk: [11.4, 10.2], spb: [12.8, 12.1], ru: [9.6, 9.1] },
  product: { msk: [14.2, 13.5], spb: [15.1, 15.6], ru: [12.3, 11.8] },
  dev: { msk: [6.1, 5.4], spb: [7.0, 6.6], ru: [5.2, 4.9] },
  qa: { msk: [13.7, 12.4], spb: [14.5, 13.9], ru: [11.9, 11.0] },
  design: { msk: [16.3, 15.8], spb: [17.2, 16.4], ru: [14.8, 14.1] },
  marketing: { msk: [10.5, 10.9], spb: [11.6, 11.2], ru: [9.4, 9.7] },
  sales: { msk: [2.4, 2.6], spb: [2.9, 3.0], ru: [2.1, 2.2] },
  hr: { msk: [9.8, 9.1], spb: [10.4, 10.0], ru: [8.7, 8.3] },
  pm: { msk: [8.9, 8.2], spb: [9.6, 9.4], ru: [7.8, 7.5] },
  other: { msk: [7.2, 7.0], spb: [7.8, 7.6], ru: [6.5, 6.4] },
};

export const areaOf = (role: string): Area => AREAS.find(([, re]) => re.test(role))?.[0] ?? 'other';
export const regionsOf = (cities: string): Region[] => REGIONS.filter(([, re]) => re.test(cities)).map(([r]) => r);

/** Up to 4: below 4 resumes per job a candidate is noticed, above 12 a plain resume is lost in the pile. */
export const levelOf = (n: number): Level => (n < 4 ? 'low' : n < 8 ? 'normal' : n < 12 ? 'high' : 'veryHigh');

export interface CompetitionRow { role: string; area: Area; region: Region; index: number; prev: number; level: Level }

/** One row per profile role and region; the whole of Russia is always there to compare with. */
export function competition(roles: string[], cities: string): CompetitionRow[] {
  const regions = [...regionsOf(cities), 'ru' as const];
  return roles.filter((r) => r.trim()).flatMap((role) => {
    const area = areaOf(role);
    return regions.map((region) => {
      const [index, prev] = INDEX[area][region];
      return { role, area, region, index, prev, level: levelOf(index) };
    });
  });
}
