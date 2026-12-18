import { useMutation, useQueryClient } from '@tanstack/react-query';
import { createStore, useStore } from '@/shared/lib/store';
import { trackerApi } from '@/features/tracker/api/tracker.api';
import { trackerKeys } from '@/features/tracker/model/useTracker';

/**
 * F-51: the end of a search. What was archived, so a new search can bring it back, and when to remind the user
 * to update their resume while they still remember the details.
 */
export interface Finished { at: string; company?: string; archived: string[]; remindAt: string }

const HALF_YEAR = 182 * 86_400_000;
export const finishStore = createStore<{ done?: Finished }>({}, 'finish');
export const useFinished = () => useStore(finishStore, (s) => s.done);
export const remindDue = (d?: Finished, now = Date.now()) => !!d && now >= new Date(d.remindAt).getTime();

export function useCloseSearch() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ note }: { note: string; company?: string }) => trackerApi.closeSearch(note),
    onSuccess: (ids, { company }) => {
      const at = new Date();
      finishStore.set({ done: { at: at.toISOString(), company, archived: ids, remindAt: new Date(at.getTime() + HALF_YEAR).toISOString() } });
      void qc.invalidateQueries({ queryKey: trackerKeys.all });
    },
  });
}

/** A new search: the old applications come back only if asked; the reminder goes with the old search. */
export function useReopenSearch() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ restore }: { restore: boolean }) => trackerApi.reopen(restore ? finishStore.get().done?.archived ?? [] : []),
    onSuccess: () => { finishStore.set({}); void qc.invalidateQueries({ queryKey: trackerKeys.all }); },
  });
}
