import { useEffect, useRef, useState } from 'react';
import { useRouterState } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';

export function RouteAnnouncer() {
  const { t } = useTranslation('common');
  const path = useRouterState({ select: (s) => s.location.pathname });
  const [msg, setMsg] = useState('');
  const first = useRef(true);
  useEffect(() => {
    const loading = t('loading');
    let done = false;
    const settle = (force = false) => {
      if (done) {
        return;
      }
      const h = document.querySelector<HTMLElement>('[data-page-title]');
      const title = h?.textContent?.trim() ?? '';
      if (!force && (!title || title === loading)) {
        return;
      }
      done = true;
      observer.disconnect();
      document.title = title && title !== loading ? `${title} · Callback` : 'Callback';
      if (first.current) {
        first.current = false;
        return;
      }
      setMsg(t('shell.routeChanged', { title }));
      h?.focus({ preventScroll: true });
      window.scrollTo({ top: 0 });
    };
    const observer = new MutationObserver(() => settle());
    observer.observe(document.body, { childList: true, subtree: true, characterData: true });
    const id = requestAnimationFrame(() => settle());
    const giveUp = setTimeout(() => settle(true), 5000);
    return () => {
      cancelAnimationFrame(id);
      clearTimeout(giveUp);
      observer.disconnect();
    };
  }, [path, t]);
  return (
    <div className="sr-only" aria-live="polite" aria-atomic="true">
      {msg}
    </div>
  );
}
