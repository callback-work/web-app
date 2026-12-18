import { useRef } from 'react';
import { Link, Outlet, useRouterState } from '@tanstack/react-router';
import { useSlidingHighlight } from '@/shared/lib/slide';
import { ButtonBase, Icon, PageHeader } from '@/shared/ui';
import type { IconName } from '@/shared/ui';
import { useT } from '@/shared/i18n';

const SECTIONS: Array<{ id: string; icon: IconName }> = [
  { id: 'mail', icon: 'mail' },
  { id: 'profile', icon: 'user' },
  { id: 'sources', icon: 'puzzle' },
  { id: 'notifications', icon: 'bell' },
  { id: 'models', icon: 'cpu' },
  { id: 'plan', icon: 'card' },
  { id: 'privacy', icon: 'shield' },
  { id: 'appearance', icon: 'sun' },
  { id: 'language', icon: 'globe' },
  { id: 'about', icon: 'info' },
];

export function SettingsLayout() {
  const { t } = useT('settings');
  const path = useRouterState({ select: (s) => s.location.pathname });
  const current = SECTIONS.find((s) => path.startsWith(`/settings/${s.id}`))?.id;
  const nav = useRef<HTMLElement>(null);
  const hl = useRef<HTMLSpanElement>(null);
  useSlidingHighlight(nav, hl, '[aria-current="page"]', current);
  return (
    <div className="stack-24">
      <PageHeader title={t('title')} />
      <div className="cb-settings">
        <nav ref={nav} aria-label={t('nav.label')} className="cb-settings-nav">
          <span ref={hl} aria-hidden="true" className="cb-settings-hl" />
          {SECTIONS.map((s) => (
            <ButtonBase key={s.id} asChild>
              <Link
                to={`/settings/${s.id}`}
                aria-current={current === s.id ? 'page' : undefined}
                className="cb-settings-link"
              >
                <Icon name={s.icon} size="sm" />
                <span data-text-style={current === s.id ? 'label' : 'body-sm'}>
                  {t(`nav.${s.id}`)}
                </span>
              </Link>
            </ButtonBase>
          ))}
        </nav>
        <div className="stack-24" style={{ minWidth: 0 }}>
          <Outlet />
        </div>
      </div>
    </div>
  );
}
