import type { Application, Vacancy } from '@/shared/model/types';
import { useDebriefs } from '@/features/events/model/debrief';
import { factsFor, useFacts } from '@/features/memory';
import type { Pace } from '@/features/profile/model/store';
import { advise, type Advice } from './navigator';
import { diagnose } from './diagnosis';
import { useExperiment } from './experiment';
import { rankAdvice, useAdviceTally } from './weights';

/**
 * F-19 + F-55: behaviour rules and outcome diagnoses together, ranked by what the user acts on.
 * A diagnosis already under an experiment stays quiet: the user is working on it.
 */
export function useNavigator(apps: Application[], vacancies: Vacancy[], pace: Pace): Advice[] {
  const debriefs = useDebriefs();
  const { facts } = useFacts();
  const exp = useExperiment();
  const tally = useAdviceTally();
  const diag = diagnose(apps, vacancies, debriefs, (s) => factsFor(facts, s).length > 0).filter((d) => d.kind !== exp?.diag);
  const base = advise(apps, vacancies, pace);
  // Overload stands alone: with three interviews this week nothing else should be suggested.
  if (base[0]?.kind === 'overload') return base;
  return rankAdvice<Advice>([...base, ...diag], tally);
}
