import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { vacanciesApi } from '../api/vacancies.api';
import type { Vacancy } from '@/shared/model/types';
import { trackerKeys } from '@/features/tracker/model/useTracker';
import type { Profile } from '@/features/profile/model/store';
import { excluded, rank } from './rank';

export const vacancyKeys = { all: ['vacancies'] as const, one: (id: string) => ['vacancies', id] as const };

export const useVacancies = () => useQuery({ queryKey: vacancyKeys.all, queryFn: vacanciesApi.list });
export const useVacancy = (id: string) => useQuery({ queryKey: vacancyKeys.one(id), queryFn: () => vacanciesApi.get(id) });

function useInvalidate() {
  const qc = useQueryClient();
  return () => void qc.invalidateQueries({ queryKey: vacancyKeys.all });
}

export const useAddVacancy = () => {
  const inv = useInvalidate();
  const qc = useQueryClient();
  return useMutation({ mutationFn: vacanciesApi.add, onSuccess: () => { inv(); void qc.invalidateQueries({ queryKey: trackerKeys.all }); } });
};

// One analysis per job at a time, whoever asks: the page may mount twice, or be opened again while the model works.
const running = new Map<string, Promise<Vacancy>>();
export function analyzeOnce(id: string) {
  if (!running.has(id)) running.set(id, vacanciesApi.analyze(id).finally(() => running.delete(id)));
  return running.get(id)!;
}
export const isAnalyzing = (id: string) => running.has(id);

export const useAnalyzeVacancy = () => {
  const inv = useInvalidate();
  const qc = useQueryClient();
  return useMutation({ mutationFn: analyzeOnce, onSuccess: () => { inv(); void qc.invalidateQueries({ queryKey: trackerKeys.all }); } });
};
export const useSaveVacancy = () => { const inv = useInvalidate(); return useMutation({ mutationFn: ({ id, saved }: { id: string; saved: boolean }) => vacanciesApi.setSaved(id, saved), onSuccess: inv }); };
export const useHideVacancy = () => { const inv = useInvalidate(); return useMutation({ mutationFn: ({ id, hidden }: { id: string; hidden: boolean }) => vacanciesApi.setHidden(id, hidden), onSuccess: inv }); };
export const useLinkVacancy = () => { const inv = useInvalidate(); return useMutation({ mutationFn: ({ id, appId }: { id: string; appId: string }) => vacanciesApi.link(id, appId), onSuccess: inv }); };

export type VacancyFilter = 'fresh' | 'saved' | 'prep';
const DAY = 86_400_000;
export const isFresh = (v: Vacancy) => Date.now() - new Date(v.postedAt).getTime() < 3 * DAY && !v.closed;

export function filterVacancies(list: Vacancy[], f: VacancyFilter, preparing: string[], profile?: Profile) {
  // A job the user already applied to stays visible even if its company is excluded later: it's their history.
  const sorted = [...list].filter((v) => v.applicationId || !excluded(v, profile))
    .sort((a, b) => Number(!!a.closed) - Number(!!b.closed) || rank(b, profile) - rank(a, profile));
  if (f === 'saved') return sorted.filter((v) => v.saved);
  if (f === 'prep') return sorted.filter((v) => preparing.includes(v.id) && !v.applicationId);
  return sorted.filter((v) => !v.applicationId);
}

/** F-07: the best fresh jobs for the profile, not applied to yet. The top three get a package prepared ahead. */
export function freshPicks(list: Vacancy[], profile: Profile, n = 3) {
  return list.filter((v) => isFresh(v) && !v.applicationId && !v.hidden && !excluded(v, profile) && rank(v, profile) >= 60)
    .sort((a, b) => rank(b, profile) - rank(a, profile)).slice(0, n);
}

/** F-08: apply, close the gaps first, or skip. */
export function verdict(score: number): 'high' | 'mid' | 'low' {
  return score >= 75 ? 'high' : score >= 60 ? 'mid' : 'low';
}
