import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { Link, useRouterState } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { ButtonBase, Icon } from '@/shared/ui';
import type { IconName } from '@/shared/ui';
import { Sheet, SheetContent, SheetHandle } from '@/shared/ui/vega';
import { FOOT_NAV, MAIN_NAV, isCurrent } from './nav';

const ACTIONS: Array<{ id: string; icon: IconName; to: string }> = [
  { id: 'addApplication', icon: 'plus', to: '/tracker' },
  { id: 'addVacancy', icon: 'vacancies', to: '/vacancies' },
  { id: 'addResume', icon: 'upload', to: '/resumes' },
];

export function BottomDock({
  badges,
  onSearch,
}: {
  badges: Partial<Record<string, number>>;
  onSearch: () => void;
}) {
  const { t } = useTranslation('common');
  const path = useRouterState({ select: (s) => s.location.pathname });
  const extraId = useId();
  const head = useRef<HTMLDivElement>(null);
  const moreBtn = useRef<HTMLButtonElement>(null);
  const [snap, setSnap] = useState(0);
  const [snapPath, setSnapPath] = useState(path);
  if (snapPath !== path) {
    setSnapPath(path);
    setSnap(0);
  }
  const [bar, setBar] = useState(88);
  const open = snap === 1;

  const tabs = MAIN_NAV.slice(0, 4);
  const extra = [...MAIN_NAV.slice(4), ...FOOT_NAV];
  const moreCurrent = extra.some((i) => isCurrent(i, path));

  useLayoutEffect(() => {
    const el = head.current;
    if (!el) {
      return () => {};
    }
    const measure = () => setBar(Math.round(el.offsetTop + el.offsetHeight));
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const close = useCallback((focusMore = false) => {
    setSnap(0);
    if (focusMore) {
      moreBtn.current?.focus();
    }
  }, []);

  useEffect(() => {
    const behind = [document.getElementById('content'), document.querySelector('.cb-topbar')];
    for (const el of behind) {
      el?.toggleAttribute('inert', open);
    }
    if (!open) {
      return () => {};
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        close(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      for (const el of behind) {
        el?.removeAttribute('inert');
      }
    };
  }, [open, close]);

  return (
    <>
      <div
        className="cb-dock-scrim"
        data-on={open || undefined}
        onClick={() => close()}
        aria-hidden="true"
      />
      <Sheet
        modal={false}
        defaultOpen
        snapPoints={[`${bar}px`, 1]}
        activeSnapPoint={snap}
        onChangeActiveSnapPoint={(s) => setSnap(s)}
      >
        <SheetContent closedBy="none" aria-label={t('nav.label')} className="cb-dock">
          <div ref={head}>
            <SheetHandle aria-label={open ? t('dock.collapse') : t('dock.expand')} />
            <nav className="cb-tabbar" aria-label={t('nav.label')}>
              {tabs.map((it) => (
                <ButtonBase key={it.id} asChild>
                  <Link
                    to={it.to}
                    className="cb-tab"
                    aria-current={isCurrent(it, path) ? 'page' : undefined}
                  >
                    <span className="cb-tab-icon">
                      <Icon name={it.icon} size="lg" />
                      {badges[it.id] ? (
                        <span className="cb-tab-badge" aria-label={`, ${badges[it.id]}`}>
                          {badges[it.id]}
                        </span>
                      ) : null}
                    </span>
                    <span data-text-style="label-sm">{t(`nav.${it.id}`)}</span>
                  </Link>
                </ButtonBase>
              ))}
              <ButtonBase
                ref={moreBtn}
                type="button"
                className="cb-tab"
                data-current={moreCurrent || undefined}
                aria-expanded={open}
                aria-controls={extraId}
                onClick={() => setSnap(open ? 0 : 1)}
              >
                <span className="cb-tab-icon">
                  <Icon name="dots" size="lg" />
                </span>
                <span data-text-style="label-sm">{t('more')}</span>
              </ButtonBase>
            </nav>
          </div>
          <div id={extraId} className="cb-dock-extra" inert={!open}>
            <section aria-label={t('dock.actions')}>
              <h2 data-text-style="body-sm" className="muted cb-dock-title">
                {t('dock.actions')}
              </h2>
              <div className="cb-dock-actions">
                <ButtonBase
                  type="button"
                  className="cb-dock-action"
                  onClick={() => {
                    close();
                    onSearch();
                  }}
                >
                  <Icon name="search" size="md" />
                  <span data-text-style="body-sm">{t('dock.search')}</span>
                </ButtonBase>
                {ACTIONS.map((a) => (
                  <ButtonBase key={a.id} asChild>
                    <Link
                      to={a.to}
                      search={{ add: true }}
                      className="cb-dock-action"
                      onClick={() => close()}
                    >
                      <Icon name={a.icon} size="md" />
                      <span data-text-style="body-sm">{t(`dock.${a.id}`)}</span>
                    </Link>
                  </ButtonBase>
                ))}
              </div>
            </section>
            <nav aria-label={t('nav.sections')}>
              <h2 data-text-style="body-sm" className="muted cb-dock-title">
                {t('nav.sections')}
              </h2>
              <div className="cb-dock-links">
                {extra.map((it) => (
                  <ButtonBase key={it.id} asChild>
                    <Link
                      to={it.to}
                      className="cb-more-link"
                      onClick={() => close()}
                      aria-current={isCurrent(it, path) ? 'page' : undefined}
                    >
                      <Icon name={it.icon} size="md" />
                      <span data-text-style="body">{t(`nav.${it.id}`)}</span>
                      <span className="spacer" />
                      <Icon name="chev" size="sm" />
                    </Link>
                  </ButtonBase>
                ))}
              </div>
            </nav>
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}
