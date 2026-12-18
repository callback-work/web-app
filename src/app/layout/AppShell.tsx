import { useEffect, useState } from 'react';
import { Link, Outlet, useNavigate, useSearch } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { Button, ButtonBase, Icon, Logo, StatusLine, TextLink } from '@/shared/ui';
import { setDemo, useDemo } from '@/shared/lib/demo';
import { useOnline, usePhone } from '@/shared/lib/media';
import { useAttentionCount } from '@/features/tracker';
import { CommandPalette } from '@/features/search';
import { useTabBadge } from '@/features/notifications';
import { SampleBar } from '@/features/onboarding';
import { useMail } from '@/features/mail';
import { useRescoreAll } from '@/features/vacancies/model/rescore';
import { DemoPanel } from '../demo/DemoPanel';
import { Sidebar } from './Sidebar';
import { BottomDock } from './BottomDock';

export function AppShell() {
  const { t } = useTranslation('common');
  const phone = usePhone();
  const search = useSearch({ strict: false }) as { palette?: boolean };
  const navigate = useNavigate();
  const [paletteOpen, setPaletteOpen] = useState(false);
  const palette = paletteOpen || Boolean(search.palette);
  const onClosePalette = () => {
    setPaletteOpen(false);
    if (search.palette) {
      void navigate({ to: '.', search: {}, replace: true, resetScroll: false });
    }
  };
  const attention = useAttentionCount();
  useTabBadge(attention);
  const badges = { today: attention || undefined, tracker: attention || undefined };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div className="cb-app" data-phone={phone || undefined}>
      <ButtonBase asChild variant="secondary" appearance="fill">
        <a
          href="#content"
          className="skip-link"
          onClick={(e) => {
            e.preventDefault();
            document.getElementById('content')?.focus();
          }}
        >
          {t('skip')}
        </a>
      </ButtonBase>
      {!phone && <Sidebar badges={badges} onSearch={() => setPaletteOpen(true)} />}
      {phone && <TopBar onSearch={() => setPaletteOpen(true)} />}
      <main id="content" tabIndex={-1} className="cb-main">
        <div className="cb-main-inner">
          <SampleBar />
          <GlobalLines />
          <Outlet />
        </div>
      </main>
      {phone && <BottomDock badges={badges} onSearch={() => setPaletteOpen(true)} />}
      <CommandPalette open={palette} onClose={onClosePalette} />
      {import.meta.env.DEV && !phone && <DemoPanel />}
    </div>
  );
}

function GlobalLines() {
  const { t } = useTranslation('common');
  const online = useOnline();
  const demo = useDemo();
  const mail = useMail((s) => s.status);
  useRescoreAll();
  const offline = !online || demo.screen === 'offline';
  return (
    <>
      {offline && (
        <StatusLine tone="warning" icon="wifi">
          {t('shell.offline')}
        </StatusLine>
      )}
      {mail === 'expired' && (
        <StatusLine
          tone="warning"
          action={{ label: t('shell.confirmAccess'), to: '/mail/connect' }}
        >
          {t('shell.mailExpired')}
        </StatusLine>
      )}
      {demo.newVersion && (
        <StatusLine
          tone="info"
          icon="refresh"
          action={{
            label: t('shell.reload'),
            onClick: () => {
              setDemo({ newVersion: false });
              window.location.reload();
            },
          }}
        >
          {t('shell.newVersion')}
        </StatusLine>
      )}
    </>
  );
}

function TopBar({ onSearch }: { onSearch: () => void }) {
  const { t } = useTranslation('common');
  return (
    <header className="cb-topbar">
      <TextLink asChild>
        <Link to="/today" className="row cb-home-link" aria-label={t('appName')}>
          <Logo size={28} />
          <span data-text-style="label-lg">{t('appName')}</span>
        </Link>
      </TextLink>
      <span className="spacer" />
      {import.meta.env.DEV && <DemoPanel variant="icon" />}
      <Button kind="transparent" size="md" square onClick={onSearch} aria-label={t('nav.search')}>
        <Icon name="search" />
      </Button>
    </header>
  );
}
