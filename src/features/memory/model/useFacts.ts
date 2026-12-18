import { useMemo } from 'react';
import { useAdaptation } from '@/features/adaptation/model/store';
import { useVacancies } from '@/features/vacancies/model/useVacancies';
import { mainResume, useResumes } from '@/features/resumes/model/useResumes';
import { useDebriefs } from '@/features/events/model/debrief';
import { collectFacts, useOwnFacts } from './facts';

const isSkill = (s: string) =>
  s.split(/\s+/).length <= 3 && !/[:\d]|стаж|опыт|образован|experience|degree|year/i.test(s);

export function useFacts() {
  const r = mainResume(useResumes().data);
  const sessions = useAdaptation((s) => s.sessions);
  const vacancies = useVacancies().data;
  const debriefs = useDebriefs();
  const own = useOwnFacts();
  const known = useMemo(
    () => [
      ...new Set([
        ...(r?.skills ?? []),
        ...(vacancies ?? [])
          .flatMap((v) => [...v.matched, ...v.gaps.map((g) => g.text)])
          .filter(isSkill),
      ]),
    ],
    [r, vacancies],
  );
  const facts = useMemo(
    () =>
      collectFacts(r, {
        sessions,
        vacancies: vacancies ?? [],
        debriefs,
        own,
        known,
      }),
    [r, sessions, vacancies, debriefs, own, known],
  );
  return { facts, known, loading: !r && !vacancies };
}
