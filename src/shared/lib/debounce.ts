import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';

export function useDebounced<A>(run: (a: A) => void, ms = 500) {
  const fn = useRef(run);
  useLayoutEffect(() => {
    fn.current = run;
  });
  const pending = useRef<{ a: A } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const flush = useCallback(() => {
    clearTimeout(timer.current);
    const p = pending.current;
    pending.current = null;
    if (p) {
      fn.current(p.a);
    }
  }, []);
  useEffect(() => flush, [flush]);
  return useCallback(
    (a: A) => {
      pending.current = { a };
      clearTimeout(timer.current);
      timer.current = setTimeout(flush, ms);
    },
    [flush, ms],
  );
}
