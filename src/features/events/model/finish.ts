import { useMutation, useQueryClient } from '@tanstack/react-query';
import { createStore, useStore } from '@/shared/lib/store';
import { trackerApi } from '@/features/tracker/api/tracker.api';
import { trackerKeys } from '@/features/tracker/model/useTracker';

export interface Finished {
  at: string;
  company?: string;
  archived: string[];
  remindAt: string;
}

const HALF_YEAR = 182 * 86_400_000;
export const finishStore = createStore<{ done?: Finished }>({}, 'finish');
export const useFinished = () => useStore(finishStore, (s) => s.done);
export const remindDue = (d?: Finished, now = Date.now()) =>
  d !== undefined && now >= new Date(d.remindAt).getTime();

export function useCloseSearch() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ note }: { note: string; company?: string }) =>
      trackerApi.closeSearch(note),
    onSuccess: (ids, { company }) => {
      const at = new Date();
      finishStore.set({
        done: {
          at: at.toISOString(),
          company,
          archived: ids,
          remindAt: new Date(at.getTime() + HALF_YEAR).toISOString(),
        },
      });
      void qc.invalidateQueries({ queryKey: trackerKeys.all });
    },
  });
}

export function useReopenSearch() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ restore }: { restore: boolean }) =>
      trackerApi.reopen(restore ? (finishStore.get().done?.archived ?? []) : []),
    onSuccess: () => {
      finishStore.set({});
      void qc.invalidateQueries({ queryKey: trackerKeys.all });
    },
  });
}
