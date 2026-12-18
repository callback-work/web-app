import { useMemo } from 'react';
import { useAdaptation } from '@/features/adaptation/model/store';
import { useVacancies } from '@/features/vacancies/model/useVacancies';
import { mainResume, useResumes } from '@/features/resumes/model/useResumes';
import { useDebriefs } from '@/features/events/model/debrief';
import { collectFacts, useOwnFacts } from './facts';

/**
 * A requirement reads as a skill name when it is short and is not about years or degrees:
 * «Power BI» is a skill, «Стаж от 1 года» and «SQL на продвинутом уровне: оконные функции» are not names to tag a fact with.
 */
const isSkill = (s: string) => s.split(/\s+/).length <= 3 && !/[:\d]|стаж|опыт|образован|experience|degree|year/i.test(s);

/** All facts, with the skills the user has or is asked for: those are the names a fact is tagged with. */
export function useFacts() {
  const r = mainResume(useResumes().data);
  const sessions = useAdaptation((s) => s.sessions);
  const vacancies = useVacancies().data;
  const debriefs = useDebriefs();
  const own = useOwnFacts();
  const known = useMemo(() => [...new Set([...(r?.skills ?? []), ...(vacancies ?? []).flatMap((v) => [...v.matched, ...v.gaps.map((g) => g.text)]).filter(isSkill)])], [r, vacancies]);
  const facts = useMemo(() => collectFacts(r, sessions, vacancies ?? [], debriefs, own, known), [r, sessions, vacancies, debriefs, own, known]);
  return { facts, known, loading: !r && !vacancies };
}
