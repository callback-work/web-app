import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { createStore, useStore } from '@/shared/lib/store';
import { currentSpace } from '@/shared/lib/idb';
import { i18next } from '@/shared/i18n';
import { toast } from '@/shared/ui';
import { useModelReady } from '@/features/models';
import { mainResume, useResumes } from '@/features/resumes/model/useResumes';
import { trackerKeys } from '@/features/tracker/model/useTracker';
import type { Vacancy } from '@/shared/model/types';
import { scoredKey, textOf, vacanciesApi } from '../api/vacancies.api';
import { analyzeOnce, isFresh, useVacancies, vacancyKeys } from './useVacancies';

/**
 * F-08: after the main resume changes, every job has the quick look against it at once (vacancies.api rescore),
 * and the model goes over the best of them one by one, in the background, so those scores become its reading.
 * Only the best TOP, plus the saved and fresh ones (up to TOP more): the quick look misses a requirement worded
 * differently, and those are the jobs the user is about to look at whatever their score. With hundreds of jobs
 * a run over all would take an hour, or cost money on a paid key. The rest stay on the quick look until opened
 * (VacancyPage asks the model then).
 *
 * The state is stored, so every tab of the space shows the same line and can stop the run. One tab does the work
 * (a browser lock); the others queue behind it and go on from where it was if it is closed.
 */
export interface Rescore { key: string; title: string; total: number; done: number; running: boolean; failed?: boolean; stopped?: boolean; finished?: boolean; ids?: string[] }

const store = createStore<Rescore>({ key: '', title: '', total: 0, done: 0, running: false }, 'rescore');
export const useRescore = () => useStore(store, (s) => (s.key ? s : null));
export const stopRescore = () => store.set((s) => ({ ...s, running: false, stopped: true }));
export const retryRescore = () => store.set((s) => ({ ...s, failed: false, stopped: false }));

const TOP = 20;
/** Edits to the main resume come field by field: the run waits until they stop. */
const SETTLE_MS = 3000;

/** What the model has to read against this resume: the best jobs still on the quick look. Ones it has read count
 *  toward TOP. A run keeps the jobs it started with: the model's scores reorder the best, and taking the new best
 *  after a stop or in another tab would walk through every job. */
function waiting(list: Vacancy[], key: string, s: Rescore) {
  const fit = (v: Vacancy) => v.scoredWith === key && v.quick && !v.hidden && !v.closed && !!textOf(v);
  if (s.key === key && s.ids) return list.filter((v) => s.ids!.includes(v.id) && fit(v));
  const ranked = list.filter((v) => v.scoredWith === key && !v.hidden && !v.closed && textOf(v))
    .sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
  const best = ranked.slice(0, TOP);
  const kept = ranked.slice(TOP).filter((v) => v.saved || isFresh(v)).slice(0, TOP);
  return [...best, ...kept].filter(fit);
}

/** A stopped or failed run waits for the user; a finished one is over until the main resume changes again. */
const settled = (s: Rescore, key: string) => s.key === key && !!(s.stopped || s.failed || s.finished);
/** This tab does the work now. */
let mine = false;

/** Mounted once, in the app shell: the run goes on whatever section is open. */
export function useRescoreAll() {
  const qc = useQueryClient();
  const model = useModelReady();
  const main = mainResume(useResumes().data);
  const list = useVacancies().data ?? [];
  const key = main ? scoredKey(main) : '';
  const s = useStore(store, (x) => x);
  const todo = key ? waiting(list, key, s).length : 0;

  useEffect(() => {
    if (!main || !model || !todo || mine || settled(s, key)) return;
    const quit = new AbortController();
    const timer = setTimeout(() => void navigator.locks.request(`callback-rescore:${currentSpace()}`, { signal: quit.signal }, async () => {
      // Whoever held the lock may have finished, or the resume changed meanwhile: look again, at fresh data.
      const was = store.get();
      if (settled(was, key)) return;
      const left = waiting(await vacanciesApi.list(), key, was);
      if (!left.length) return;
      mine = true;
      const ids = was.key === key && was.ids ? was.ids : left.map((v) => v.id);
      store.set({ key, title: main.title, ids, total: ids.length, done: ids.length - left.length, running: true });
      try {
        for (const v of left) {
          const now = store.get();
          if (now.key !== key || !now.running) return;
          try {
            await analyzeOnce(v.id);
          } catch {
            store.set((x) => ({ ...x, running: false, failed: true }));
            return;
          }
          store.set((x) => ({ ...x, done: x.done + 1 }));
          void qc.invalidateQueries({ queryKey: vacancyKeys.all });
          void qc.invalidateQueries({ queryKey: trackerKeys.all });
        }
        store.set((x) => ({ ...x, running: false, finished: true }));
        toast(i18next.t('vacancies:rescore.done', { title: main.title }), { icon: 'check' });
      } finally {
        mine = false;
      }
    }).catch(() => { /* given up before it got the lock */ }), s.key === key ? 0 : SETTLE_MS);
    return () => { clearTimeout(timer); quit.abort(); };
  }, [key, model, todo, s.stopped, s.failed, s.finished]); // eslint-disable-line react-hooks/exhaustive-deps
}
