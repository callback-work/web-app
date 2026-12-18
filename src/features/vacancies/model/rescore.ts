import { useEffect, useEffectEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { createStore, useStore } from '@/shared/lib/store';
import { currentSpace } from '@/shared/lib/idb';
import { i18next } from '@/shared/i18n';
import { toast } from '@/shared/ui';
import { useModelReady } from '@/features/models/model/store';
import { mainResume, useResumes } from '@/features/resumes/model/useResumes';
import { trackerKeys } from '@/features/tracker/model/useTracker';
import type { Vacancy } from '@/shared/model/types';
import { scoredKey, textOf, vacanciesApi } from '../api/vacancies.api';
import { analyzeOnce, isFresh, useVacancies, vacancyKeys } from './useVacancies';

export interface Rescore {
  key: string;
  title: string;
  total: number;
  done: number;
  running: boolean;
  failed?: boolean;
  stopped?: boolean;
  finished?: boolean;
  ids?: string[];
}

const store = createStore<Rescore>(
  { key: '', title: '', total: 0, done: 0, running: false },
  'rescore',
);
export const useRescore = () => useStore(store, (s) => (s.key ? s : null));
export const stopRescore = () => store.set((s) => ({ ...s, running: false, stopped: true }));
export const retryRescore = () => store.set((s) => ({ ...s, failed: false, stopped: false }));

const TOP = 20;
const SETTLE_MS = 3000;

function waiting(list: Vacancy[], key: string, s: Rescore) {
  const fit = (v: Vacancy) =>
    v.scoredWith === key && v.quick && !v.hidden && !v.closed && Boolean(textOf(v));
  const { ids } = s;
  if (s.key === key && ids) {
    return list.filter((v) => ids.includes(v.id) && fit(v));
  }
  const ranked = list
    .filter((v) => v.scoredWith === key && !v.hidden && !v.closed && textOf(v))
    .toSorted((a, b) => (b.score ?? 0) - (a.score ?? 0));
  const best = ranked.slice(0, TOP);
  const kept = ranked
    .slice(TOP)
    .filter((v) => v.saved || isFresh(v))
    .slice(0, TOP);
  return [...best, ...kept].filter(fit);
}

const settled = (s: Rescore, key: string) =>
  s.key === key && Boolean(s.stopped || s.failed || s.finished);
let mine = false;

export function useRescoreAll() {
  const qc = useQueryClient();
  const model = useModelReady();
  const main = mainResume(useResumes().data);
  const list = useVacancies().data ?? [];
  const key = main ? scoredKey(main) : '';
  const s = useStore(store, (x) => x);
  const todo = key ? waiting(list, key, s).length : 0;

  const schedule = useEffectEvent(() => {
    if (!main || !model || !todo || mine || settled(s, key)) {
      return () => {};
    }
    const quit = new AbortController();
    const run = async () => {
      try {
        await navigator.locks.request(
          `callback-rescore:${currentSpace()}`,
          { signal: quit.signal },
          async () => {
            const was = store.get();
            if (settled(was, key)) {
              return;
            }
            const left = waiting(await vacanciesApi.list(), key, was);
            if (left.length === 0) {
              return;
            }
            mine = true;
            const ids = was.key === key && was.ids ? was.ids : left.map((v) => v.id);
            store.set({
              key,
              title: main.title,
              ids,
              total: ids.length,
              done: ids.length - left.length,
              running: true,
            });
            try {
              for (const v of left) {
                const now = store.get();
                if (now.key !== key || !now.running) {
                  return;
                }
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
          },
        );
      } catch {}
    };
    const timer = setTimeout(
      () => {
        void run();
      },
      s.key === key ? 0 : SETTLE_MS,
    );
    return () => {
      clearTimeout(timer);
      quit.abort();
    };
  });
  useEffect(() => schedule(), [key, model, todo, s.stopped, s.failed, s.finished]);
}
