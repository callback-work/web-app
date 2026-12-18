import { createStore, useStore } from '@/shared/lib/store';

interface Tally {
  done: number;
  skipped: number;
  lastSkip?: string;
}
const store = createStore<{ kinds: Record<string, Tally> }>({ kinds: {} }, 'navigator');
export const useAdviceTally = () => useStore(store, (s) => s.kinds);
export const resetAdviceTally = () => store.set({ kinds: {} });

export function recordAdvice(kind: string, what: 'done' | 'skip') {
  store.set((s) => {
    const t = s.kinds[kind] ?? { done: 0, skipped: 0 };
    const next =
      what === 'done'
        ? { ...t, done: t.done + 1 }
        : { ...t, skipped: t.skipped + 1, lastSkip: new Date().toISOString() };
    return { kinds: { ...s.kinds, [kind]: next } };
  });
}

const REST = 14 * 86_400_000;
export const resting = (t: Tally | undefined, now = Date.now()) => {
  if (!t?.lastSkip) {
    return false;
  }
  return t.done === 0 && t.skipped >= 3 && now - new Date(t.lastSkip).getTime() < REST;
};
export const weight = (t: Tally | undefined) =>
  ((t?.done ?? 0) + 1) / ((t?.done ?? 0) + (t?.skipped ?? 0) + 2);

export function rankAdvice<A extends { kind: string }>(
  advice: A[],
  kinds: Record<string, Tally>,
): A[] {
  return advice
    .filter((a) => !resting(kinds[a.kind]))
    .map((a, i) => ({ a, i, w: weight(kinds[a.kind]) }))
    .toSorted((x, y) => y.w - x.w || x.i - y.i)
    .map((x) => x.a);
}
