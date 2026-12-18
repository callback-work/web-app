import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { createStore, useStore } from '@/shared/lib/store';
import { i18next } from '@/shared/i18n';
import { toast } from '@/shared/ui';
import { useModelReady } from '@/features/models';
import { mainResume, useResumes } from '@/features/resumes/model/useResumes';
import { trackerKeys } from '@/features/tracker/model/useTracker';
import type { Vacancy } from '@/shared/model/types';
import { scoredKey, textOf } from '../api/vacancies.api';
import { analyzeOnce, useVacancies, vacancyKeys } from './useVacancies';

/**
 * F-08: after the main resume changes, every job has the quick look against it at once (vacancies.api rescore),
 * and the model goes over them one by one, in the background, so the scores become its reading.
 * The progress is a line on «Вакансии»; the user can stop it, and it waits until the main resume changes again.
 */
export interface Rescore { key: string; title: string; total: number; done: number; running: boolean; failed?: boolean; stopped?: boolean }

const store = createStore<Rescore | null>(null);
export const useRescore = () => useStore(store, (s) => s);
export function stopRescore() {
  const s = store.get();
  if (s) store.set({ ...s, running: false, stopped: true });
}
export function retryRescore() {
  const s = store.get();
  if (s) store.set({ ...s, failed: false, stopped: false });
}

/** Jobs still on the quick look against this resume: what the model has to read. */
const waiting = (list: Vacancy[], key: string) => list.filter((v) => v.quick && v.scoredWith === key && !v.hidden && !v.closed && textOf(v));

/** Mounted once, in the app shell: the run goes on whatever section is open. */
export function useRescoreAll() {
  const qc = useQueryClient();
  const model = useModelReady();
  const main = mainResume(useResumes().data);
  const list = useVacancies().data ?? [];
  const key = main ? scoredKey(main) : '';
  const todo = key ? waiting(list, key) : [];
  const s = useStore(store, (x) => x);

  useEffect(() => {
    if (!main || !model || !todo.length) return;
    // A new main resume starts a new run; a stopped or failed one waits for the user.
    if (s?.key === key && (s.running || s.stopped || s.failed)) return;
    const total = (s?.key === key ? s.done : 0) + todo.length;
    const start = { key, title: main.title, total, done: total - todo.length, running: true };
    // Two tabs of Callback would both run it: the browser lock lets one do the work.
    void navigator.locks.request('callback-rescore', { ifAvailable: true }, async (lock) => {
      if (!lock) return;
      store.set(start);
      let done = start.done;
      for (const v of todo) {
        const now = store.get();
        if (!now || now.key !== key || !now.running) return;
        try {
          await analyzeOnce(v.id);
        } catch {
          store.set({ ...store.get()!, running: false, failed: true });
          return;
        }
        done += 1;
        store.set({ ...store.get()!, done });
        void qc.invalidateQueries({ queryKey: vacancyKeys.all });
        void qc.invalidateQueries({ queryKey: trackerKeys.all });
      }
      store.set({ ...store.get()!, running: false });
      toast(i18next.t('vacancies:rescore.done', { title: main.title }), { icon: 'check' });
    });
  }, [key, model, todo.length, s?.stopped, s?.failed]); // eslint-disable-line react-hooks/exhaustive-deps
}
