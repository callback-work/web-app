import { useApplications } from '@/features/tracker/model/useTracker';
import { useResumes } from '@/features/resumes/model/useResumes';
import { CITIES, ROLES } from '@/shared/model/dictionaries';
import { useVacancies } from './useVacancies';

const uniq = (xs: (string | undefined)[]) => [...new Set(xs.map((x) => x?.trim()).filter((x): x is string => !!x))];

/**
 * Suggestions for free-text fields, from what the user already has: companies and titles from jobs and applications,
 * skills from jobs and resumes, plus the short dictionaries. Local data only, nothing is fetched for it.
 */
export function useSuggest() {
  const vacancies = useVacancies().data ?? [];
  const apps = useApplications().data ?? [];
  const resumes = useResumes().data ?? [];
  return {
    companies: uniq([...apps.map((a) => a.company), ...vacancies.map((v) => v.company)]),
    titles: uniq([...vacancies.map((v) => v.title), ...apps.map((a) => a.title), ...ROLES]),
    /** Titles at one company first: adding an application there most likely means one of its jobs. */
    titlesAt: (company: string) => uniq([
      ...vacancies.filter((v) => v.company === company.trim()).map((v) => v.title),
      ...vacancies.map((v) => v.title), ...ROLES,
    ]),
    roles: uniq([...ROLES, ...vacancies.map((v) => v.title)]),
    skills: uniq([...vacancies.flatMap((v) => [...v.matched, ...v.gaps.map((g) => g.text)]), ...resumes.flatMap((r) => r.skills)]),
    cities: uniq([...CITIES, ...vacancies.map((v) => v.city)]),
  };
}
