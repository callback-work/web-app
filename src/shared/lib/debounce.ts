import { useCallback, useEffect, useRef } from 'react';

/**
 * Runs `run` with the latest argument `ms` after the last call, and once more on unmount if a call is still waiting.
 * For forms that save to the mock server: every save is a round trip, a write of the whole db and a refetch,
 * so saving on each keystroke makes typing lag. The field keeps its own state; only the save waits.
 */
export function useDebounced<A>(run: (a: A) => void, ms = 500) {
  const fn = useRef(run);
  fn.current = run;
  const pending = useRef<{ a: A } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const flush = useCallback(() => {
    clearTimeout(timer.current);
    const p = pending.current;
    pending.current = null;
    if (p) fn.current(p.a);
  }, []);
  useEffect(() => flush, [flush]);
  return useCallback((a: A) => {
    pending.current = { a };
    clearTimeout(timer.current);
    timer.current = setTimeout(flush, ms);
  }, [flush, ms]);
}
