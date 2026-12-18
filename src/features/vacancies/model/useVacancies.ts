import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { vacanciesApi } from '../api/vacancies.api';
import type { Vacancy } from '@/shared/model/types';
import { trackerKeys } from '@/features/tracker/model/useTracker';
import type { Profile } from '@/features/profile/model/store';
import { excluded, rank } from './rank';

export const vacancyKeys = {
  all: ['vacancies'] as const,
  one: (id: string) => ['vacancies', id] as const,
};

export const useVacancies = () =>
  useQuery({ queryKey: vacancyKeys.all, queryFn: vacanciesApi.list });
export const useVacancy = (id: string) =>
  useQuery({ queryKey: vacancyKeys.one(id), queryFn: async () => vacanciesApi.get(id) });

function useInvalidate() {
  const qc = useQueryClient();
  return () => {
    void qc.invalidateQueries({ queryKey: vacancyKeys.all });
  };
}

export const useAddVacancy = () => {
  const inv = useInvalidate();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: vacanciesApi.add,
    onSuccess: () => {
      inv();
      void qc.invalidateQueries({ queryKey: trackerKeys.all });
    },
  });
};

const running = new Map<string, Promise<Vacancy>>();
async function analyzeTracked(id: string) {
  try {
    return await vacanciesApi.analyze(id);
  } finally {
    running.delete(id);
  }
}
export function analyzeOnce(id: string) {
  const current = running.get(id);
  if (current) {
    return current;
  }
  const next = analyzeTracked(id);
  running.set(id, next);
  return next;
}
export const isAnalyzing = (id: string) => running.has(id);

export const useAnalyzeVacancy = () => {
  const inv = useInvalidate();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: analyzeOnce,
    onSuccess: () => {
      inv();
      void qc.invalidateQueries({ queryKey: trackerKeys.all });
    },
  });
};
export const useSaveVacancy = () => {
  const inv = useInvalidate();
  return useMutation({
    mutationFn: async ({ id, saved }: { id: string; saved: boolean }) =>
      vacanciesApi.setSaved(id, saved),
    onSuccess: inv,
  });
};
export const useHideVacancy = () => {
  const inv = useInvalidate();
  return useMutation({
    mutationFn: async ({ id, hidden }: { id: string; hidden: boolean }) =>
      vacanciesApi.setHidden(id, hidden),
    onSuccess: inv,
  });
};
export const useLinkVacancy = () => {
  const inv = useInvalidate();
  return useMutation({
    mutationFn: async ({ id, appId }: { id: string; appId: string }) =>
      vacanciesApi.link(id, appId),
    onSuccess: inv,
  });
};

export type VacancyFilter = 'fresh' | 'saved' | 'prep';
const DAY = 86_400_000;
export const isFresh = (v: Vacancy) =>
  Date.now() - new Date(v.postedAt).getTime() < 3 * DAY && !v.closed;

export function filterVacancies(
  list: Vacancy[],
  f: VacancyFilter,
  preparing: string[],
  profile?: Profile,
) {
  const sorted = list
    .filter((v) => v.applicationId || !excluded(v, profile))
    .toSorted(
      (a, b) =>
        Number(Boolean(a.closed)) - Number(Boolean(b.closed)) ||
        rank(b, profile) - rank(a, profile),
    );
  if (f === 'saved') {
    return sorted.filter((v) => v.saved);
  }
  if (f === 'prep') {
    return sorted.filter((v) => preparing.includes(v.id) && !v.applicationId);
  }
  return sorted.filter((v) => !v.applicationId);
}

export function freshPicks(list: Vacancy[], profile: Profile, n = 3) {
  return list
    .filter(
      (v) =>
        isFresh(v) &&
        !v.applicationId &&
        !v.hidden &&
        !excluded(v, profile) &&
        rank(v, profile) >= 60,
    )
    .toSorted((a, b) => rank(b, profile) - rank(a, profile))
    .slice(0, n);
}

export function verdict(score: number): 'high' | 'mid' | 'low' {
  return score >= 75 ? 'high' : score >= 60 ? 'mid' : 'low';
}
