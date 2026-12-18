import type { Application, Vacancy } from '@/shared/model/types';
import { useDebriefs } from '@/features/events/model/debrief';
import { factsFor } from '@/features/memory/model/facts';
import { useFacts } from '@/features/memory/model/useFacts';
import type { Pace } from '@/features/profile/model/store';
import { advise } from './navigator';
import type { Advice } from './navigator';
import { diagnose } from './diagnosis';
import { useExperiment } from './experiment';
import { rankAdvice, useAdviceTally } from './weights';

export function useNavigator(apps: Application[], vacancies: Vacancy[], pace: Pace): Advice[] {
  const debriefs = useDebriefs();
  const { facts } = useFacts();
  const exp = useExperiment();
  const tally = useAdviceTally();
  const diag = diagnose(apps, vacancies, debriefs, {
    backed: (s) => factsFor(facts, s).length > 0,
  }).filter((d) => d.kind !== exp?.diag);
  const base = advise(apps, vacancies, pace);
  if (base[0]?.kind === 'overload') {
    return base;
  }
  return rankAdvice<Advice>([...base, ...diag], tally);
}
