import { createStore, useStore } from '@/shared/lib/store';
import { demoStore } from '@/shared/lib/demo';

export const COLLECT_TOTAL = 380;

export type CollectStatus = 'idle' | 'run' | 'done' | 'stopped' | 'expired' | 'empty';
export interface CollectState { status: CollectStatus; n: number; resumed: boolean }

/** M-05: the collection runs here, not in the page, so "Continue in the background" leaves it running. */
export const collectStore = createStore<CollectState>({ status: 'idle', n: 0, resumed: false });
export const useCollect = <S,>(select: (s: CollectState) => S) => useStore(collectStore, select);

let timer: ReturnType<typeof setInterval> | undefined;

function run() {
  clearInterval(timer);
  const screen = demoStore.get().screen;
  timer = setInterval(() => collectStore.set((s) => {
    const n = Math.min(COLLECT_TOTAL, s.n + 23);
    if (screen === 'error' && !s.resumed && n > COLLECT_TOTAL * 0.5) { clearInterval(timer); return { ...s, status: 'expired' }; }
    if (n >= COLLECT_TOTAL) { clearInterval(timer); return { ...s, n, status: screen === 'empty' ? 'empty' : 'done' }; }
    return { ...s, n };
  }), 160);
}

export function startCollect() {
  collectStore.set({ status: 'run', n: 0, resumed: false });
  run();
}

/** After the access is confirmed again: on from the same letter. */
export function resumeCollect() {
  collectStore.set((s) => ({ ...s, status: 'run', resumed: true }));
  run();
}

/** What is found is kept. */
export function stopCollect() {
  clearInterval(timer);
  collectStore.set((s) => ({ ...s, status: 'stopped' }));
}
