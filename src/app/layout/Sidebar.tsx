import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from 'react';
import { Link, useRouterState } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { Button, ButtonBase, Hint, Icon, Kbd, Logo } from '@/shared/ui';
import { readStored, writeStored } from '@/shared/lib/storage';
import { useReducedMotion } from '@/shared/lib/media';
import { FOOT_NAV, MAIN_NAV, isCurrent } from './nav';
import type { NavItem } from './nav';

const OPEN_W = 232;
const CLOSED_W = 52;

interface Spring {
  x: number;
  v: number;
  t: number;
  k: number;
  c: number;
}
const spring = (x: number, k: number, c: number, reduce: boolean): Spring => ({
  x,
  v: 0,
  t: x,
  k,
  c: reduce ? 2 * Math.sqrt(k) : c,
});
const step = (s: Spring, dt: number) => {
  const a = -s.k * (s.x - s.t) - s.c * s.v;
  s.v += a * dt;
  s.x += s.v * dt;
};
const settled = (s: Spring) => Math.abs(s.x - s.t) < 0.001 && Math.abs(s.v) < 0.001;

export function Sidebar({
  badges,
  onSearch,
}: {
  badges: Partial<Record<string, number>>;
  onSearch: () => void;
}) {
  const { t } = useTranslation('common');
  const path = useRouterState({ select: (s) => s.location.pathname });
  const reduce = useReducedMotion();
  const [open, setOpen] = useState(() => readStored('sidebarOpen', true));
  const asideRef = useRef<HTMLElement>(null);
  const hlRef = useRef<HTMLSpanElement>(null);
  const arrowRef = useRef<SVGSVGElement>(null);
  const logoRef = useRef<HTMLSpanElement>(null);
  const navRef = useRef<HTMLElement>(null);
  const engine = useRef<{
    W: Spring;
    R: Spring;
    Y: Spring;
    L: Spring[];
    raf: number;
    timers: Array<{ t: number; fn: () => void }>;
  } | null>(null);

  const activeIndex = MAIN_NAV.findIndex((i) => isCurrent(i, path));

  const paint = () => {
    const e = engine.current;
    const aside = asideRef.current;
    if (!e || !aside) {
      return;
    }
    const clamp = (v: number) => Math.max(0, Math.min(1, v));
    aside.style.width = `${e.W.x.toFixed(2)}px`;
    if (arrowRef.current) {
      arrowRef.current.style.transform = `rotate(${(180 * e.R.x).toFixed(2)}deg)`;
    }
    if (logoRef.current) {
      logoRef.current.style.opacity = clamp(1 - e.R.x * 2).toFixed(3);
    }
    for (const [i, el] of aside.querySelectorAll<HTMLElement>('[data-lb]').entries()) {
      const o = clamp(e.L[i]?.x ?? 1);
      el.style.opacity = o.toFixed(3);
      el.style.transform = `translateX(${((1 - o) * -10).toFixed(2)}px)`;
      el.style.visibility = o < 0.02 ? 'hidden' : 'visible';
    }
    if (hlRef.current) {
      hlRef.current.style.transform = `translateY(${e.Y.x.toFixed(2)}px)`;
    }
  };

  const run = () => {
    const e = engine.current;
    if (!e || e.raf) {
      return;
    }
    let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min((now - last) / 1000, 1 / 30);
      last = now;
      for (let i = e.timers.length - 1; i >= 0; i -= 1) {
        if ((e.timers[i].t -= dt) <= 0) {
          e.timers.splice(i, 1)[0].fn();
        }
      }
      for (let k = 0; k < 4; k += 1) {
        for (const s of [e.W, e.R, e.Y, ...e.L]) {
          step(s, dt / 4);
        }
      }
      paint();
      if ([e.W, e.R, e.Y, ...e.L].every(settled) && e.timers.length === 0) {
        e.raf = 0;
        return;
      }
      e.raf = requestAnimationFrame(loop);
    };
    e.raf = requestAnimationFrame(loop);
  };

  const resetEngine = useEffectEvent(() => {
    const n = asideRef.current?.querySelectorAll('[data-lb]').length ?? 0;
    engine.current = {
      W: spring(open ? OPEN_W : CLOSED_W, 260, 24, reduce),
      R: spring(open ? 0 : 1, 300, 22, reduce),
      Y: spring(0, 380, 28, reduce),
      L: Array.from({ length: n }, () => spring(open ? 1 : 0, 300, 26, reduce)),
      raf: 0,
      timers: [],
    };
    paint();
  });
  useLayoutEffect(() => {
    resetEngine();
    return () => cancelAnimationFrame(engine.current?.raf ?? 0);
  }, [reduce]);

  useLayoutEffect(() => {
    const e = engine.current;
    const el = navRef.current?.querySelectorAll<HTMLElement>('[data-item]')[activeIndex];
    if (hlRef.current) {
      hlRef.current.style.opacity = el ? '1' : '0';
    }
    if (!e || !el) {
      return;
    }
    const first = e.Y.x === 0 && e.Y.t === 0;
    e.Y.t = el.offsetTop;
    if (first) {
      e.Y.x = e.Y.t;
      paint();
    } else {
      run();
    }
  }, [activeIndex]);

  const onToggle = () => {
    const e = engine.current;
    const next = !open;
    setOpen(next);
    writeStored('sidebarOpen', next);
    if (!e) {
      return;
    }
    e.W.t = next ? OPEN_W : CLOSED_W;
    e.R.t = next ? 0 : 1;
    for (const [i, l] of e.L.entries()) {
      if (next) {
        e.timers.push({
          t: 0.06 + i * 0.04,
          fn: () => {
            l.t = 1;
          },
        });
      } else {
        l.t = 0;
      }
    }
    run();
  };

  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      if ((ev.metaKey || ev.ctrlKey) && ev.key === '\\') {
        ev.preventDefault();
        onToggle();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const item = (it: NavItem, i?: number) => {
    const current = isCurrent(it, path);
    const n = badges[it.id];
    return (
      <Hint
        key={it.id}
        label={n ? `${t(`nav.${it.id}`)} · ${n}` : t(`nav.${it.id}`)}
        placement="right"
        off={open}
      >
        <ButtonBase asChild>
          <Link
            to={it.to}
            data-item={i == null ? undefined : true}
            className="cb-side-item"
            aria-current={current ? 'page' : undefined}
            data-solo={i == null && current ? true : undefined}
          >
            <Icon name={it.icon} size="md" />
            <span data-lb data-text-style="body-sm" className="cb-side-label">
              {t(`nav.${it.id}`)}
              {n ? (
                <span
                  data-text-style="label-sm"
                  className="cb-side-badge"
                  data-tone={it.id === 'today' ? 'amber' : undefined}
                  aria-label={`, ${n}`}
                >
                  {n}
                </span>
              ) : null}
            </span>
          </Link>
        </ButtonBase>
      </Hint>
    );
  };

  return (
    <div className="cb-side-wrap">
      <aside
        ref={asideRef}
        className="cb-side"
        aria-label={t('nav.label')}
        style={{ width: open ? OPEN_W : CLOSED_W }}
      >
        <div className="cb-side-head">
          <span ref={logoRef} style={{ display: 'inline-flex' }}>
            <Logo size={24} />
          </span>
          <span
            data-lb
            data-text-style="label"
            className="cb-side-label"
            style={{ marginLeft: 10 }}
          >
            {t('appName')}
          </span>
          <Hint
            label={
              <>
                {open ? t('nav.collapse') : t('nav.expand')} <Kbd>{'Ctrl+\\'}</Kbd>
              </>
            }
          >
            <Button
              kind="ghost"
              square
              className="cb-side-toggle"
              onClick={onToggle}
              aria-label={open ? t('nav.collapse') : t('nav.expand')}
              aria-expanded={open}
            >
              <svg
                ref={arrowRef}
                aria-hidden="true"
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.9"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M14.5 6.5 9 12l5.5 5.5" />
              </svg>
            </Button>
          </Hint>
        </div>
        <Hint
          label={
            <>
              {t('nav.search')} <Kbd>⌘K</Kbd>
            </>
          }
          placement="right"
          off={open}
        >
          <ButtonBase type="button" className="cb-side-item cb-side-search" onClick={onSearch}>
            <Icon name="search" size="md" />
            <span data-lb data-text-style="body-sm" className="cb-side-label">
              {t('nav.search')}
              <Kbd>⌘K</Kbd>
            </span>
          </ButtonBase>
        </Hint>
        <nav ref={navRef} aria-label={t('nav.sections')} className="cb-side-nav">
          <span ref={hlRef} aria-hidden="true" className="cb-side-hl" />
          {MAIN_NAV.map((it, i) => item(it, i))}
        </nav>
        <span style={{ flex: 1 }} />
        <div className="cb-side-nav">{FOOT_NAV.map((it) => item(it))}</div>
      </aside>
    </div>
  );
}
