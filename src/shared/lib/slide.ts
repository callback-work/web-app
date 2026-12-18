import { useEffect, useEffectEvent, useLayoutEffect, useRef } from 'react';
import type { RefObject } from 'react';
import { useReducedMotion } from './media';

interface Spring {
  x: number;
  v: number;
  t: number;
}
const K = 380;
const C = 28;
const step = (s: Spring, dt: number, c: number) => {
  const a = -K * (s.x - s.t) - c * s.v;
  s.v += a * dt;
  s.x += s.v * dt;
};
const settled = (s: Spring) => Math.abs(s.x - s.t) < 0.05 && Math.abs(s.v) < 0.05;

export function useSlidingHighlight(
  nav: RefObject<HTMLElement | null>,
  hl: RefObject<HTMLElement | null>,
  selector: string,
  key: unknown,
) {
  const reduce = useReducedMotion();
  const s = useRef<{ x: Spring; y: Spring; w: Spring; h: Spring; raf: number } | null>(null);
  const paint = () => {
    const e = s.current;
    const el = hl.current;
    if (!e || !el) {
      return;
    }
    el.style.setProperty('transform', `translate(${e.x.x.toFixed(2)}px, ${e.y.x.toFixed(2)}px)`);
    el.style.setProperty('width', `${e.w.x.toFixed(2)}px`);
    el.style.setProperty('height', `${e.h.x.toFixed(2)}px`);
  };
  const place = useEffectEvent((jump: boolean) => {
    const item = nav.current?.querySelector<HTMLElement>(selector);
    if (hl.current) {
      hl.current.style.setProperty('opacity', item ? '1' : '0');
    }
    if (!item) {
      return;
    }
    const to = { x: item.offsetLeft, y: item.offsetTop, w: item.offsetWidth, h: item.offsetHeight };
    if (!s.current || jump || reduce) {
      const at = (v: number): Spring => ({ x: v, v: 0, t: v });
      cancelAnimationFrame(s.current?.raf ?? 0);
      s.current = { x: at(to.x), y: at(to.y), w: at(to.w), h: at(to.h), raf: 0 };
      paint();
      return;
    }
    const e = s.current;
    e.x.t = to.x;
    e.y.t = to.y;
    e.w.t = to.w;
    e.h.t = to.h;
    if (e.raf) {
      return;
    }
    let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min((now - last) / 1000, 1 / 30);
      last = now;
      const all = [e.x, e.y, e.w, e.h];
      for (let k = 0; k < 4; k += 1) {
        for (const sp of all) {
          step(sp, dt / 4, C);
        }
      }
      paint();
      if (all.every(settled)) {
        for (const sp of all) {
          sp.x = sp.t;
          sp.v = 0;
        }
        paint();
        e.raf = 0;
        return;
      }
      e.raf = requestAnimationFrame(loop);
    };
    e.raf = requestAnimationFrame(loop);
  });
  useLayoutEffect(() => place(!s.current), [key]);
  useEffect(() => {
    const el = nav.current;
    if (!el || typeof ResizeObserver === 'undefined') {
      return () => {};
    }
    const ro = new ResizeObserver(() => place(true));
    ro.observe(el);
    return () => {
      ro.disconnect();
      cancelAnimationFrame(s.current?.raf ?? 0);
    };
  }, [nav]);
}
