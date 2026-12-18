import { createStore, useStore } from '@/shared/lib/store';
import { ApiError } from '@/shared/api/client';
import { i18next } from '@/shared/i18n';
import { toast } from '@/shared/ui';
import type { Resume, Vacancy } from '@/shared/model/types';
import { generatePackage, type GenProgress } from './generate';
import { getSession, saveSession } from './store';

/**
 * A-03: the generation runs here, not in the screen: the user may leave for another section and is told when
 * the package is ready. One run per job at a time; the state is in memory, a reload starts over.
 */
export interface Run extends GenProgress { error?: string }

const runs = createStore<Record<string, Run>>({});
const stops = new Map<string, AbortController>();
const set = (id: string, run: Run | null) => runs.set((st) => {
  const next = { ...st };
  if (run) next[id] = run; else delete next[id];
  return next;
});

export const useRun = (vacancyId: string) => useStore(runs, (st) => st[vacancyId]);

export function startGenerate(v: Vacancy, r: Resume, via?: string) {
  if (stops.has(v.id)) return;
  const stop = new AbortController();
  stops.set(v.id, stop);
  set(v.id, { step: 0, edits: 0 });
  const s = getSession(v.id, r.id);
  generatePackage(v, r, s, { via, signal: stop.signal, onProgress: (p) => set(v.id, p) })
    .then((made) => {
      // Answers can't change while it runs, but take the session as it is now, not as it was.
      saveSession({ ...getSession(v.id, r.id), ...made, generatedAt: new Date().toISOString(), ahead: false });
      set(v.id, null);
      const here = location.hash.startsWith(`#/adapt/${v.id}/generate`);
      if (here) location.hash = `#/adapt/${v.id}/package`;
      else toast(i18next.t('adaptation:gen.doneFor', { company: v.company }), { action: { label: i18next.t('adaptation:gen.open'), onClick: () => { location.hash = `#/adapt/${v.id}/package`; } } });
    })
    .catch((e) => {
      if (stop.signal.aborted) { set(v.id, null); return; }
      set(v.id, { step: runs.get()[v.id]?.step ?? 0, edits: 0, error: e instanceof ApiError ? e.code : 'server' });
    })
    .finally(() => stops.delete(v.id));
}

export function stopGenerate(vacancyId: string) {
  stops.get(vacancyId)?.abort();
  stops.delete(vacancyId);
  set(vacancyId, null);
}
