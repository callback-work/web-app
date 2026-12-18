import { useState } from 'react';
import type { ReactNode } from 'react';
import { Link, useSearch } from '@tanstack/react-router';
import { Button, Empty, Icon, Logo, StageBadge, StatusLine, TextLink, TileIcon } from '@/shared/ui';
import type { IconName } from '@/shared/ui';
import { useT } from '@/shared/i18n';
import { usePhone } from '@/shared/lib/media';
import { extensionSupported } from '@/features/onboarding/model/store';

export function LandingPage() {
  const { t } = useT('landing');
  const phone = usePhone();
  const search = useSearch({ strict: false }) as { state?: 'down'; ref?: string };
  const [okSafari, setOkSafari] = useState(false);
  const features = t('features', { returnObjects: true }) as Array<{
    icon: IconName;
    t: string;
    s: string;
  }>;
  if (search.state === 'down') {
    return (
      <div className="cb-bare-inner">
        <Head />
        <h1 className="sr-only" data-page-title>
          {t('down.title')}
        </h1>
        <Empty
          icon="wifi"
          title={t('down.title')}
          text={t('down.text')}
          actions={
            <Button size="md" icon="refresh" onClick={() => window.location.reload()}>
              {t('common:retry')}
            </Button>
          }
        />
      </div>
    );
  }
  return (
    <div className="cb-landing">
      <Head />
      {!extensionSupported() && !phone && !okSafari && (
        <div className="cb-bare-inner" style={{ paddingBottom: 0 }}>
          <StatusLine tone="info" action={{ label: t('ok'), onClick: () => setOkSafari(true) }}>
            {t('safari')}
          </StatusLine>
        </div>
      )}
      {phone && (
        <div className="cb-bare-inner" style={{ paddingBottom: 0 }}>
          <StatusLine tone="info">{t('phone')}</StatusLine>
        </div>
      )}
      {search.ref && (
        <div className="cb-bare-inner" style={{ paddingBottom: 0 }}>
          <StatusLine tone="success" icon="spark">
            {t('billing:invite.landing')}
          </StatusLine>
        </div>
      )}
      <section className="cb-hero">
        <h1 className="cb-hero-title" data-page-title tabIndex={-1}>
          {t('hero')}
        </h1>
        <p className="cb-hero-lead">{t('lead')}</p>
        <div className="row-wrap" style={{ justifyContent: 'center' }}>
          <Button size="md" to="/start">
            {t('open')}
          </Button>
          <Button size="md" kind="ghost" icon="puzzle" to="/extension">
            {t('ext')}
          </Button>
        </div>
        <p data-text-style="body-sm" className="muted">
          {t('note')}
        </p>
        <Button kind="transparent" icon="search" to="/check">
          {t('check')}
        </Button>
      </section>
      <div className="cb-bare-inner" style={{ paddingTop: 0 }}>
        <figure className="cb-mini" aria-label={t('preview')}>
          <div className="cb-mini-side" aria-hidden="true">
            {['70%', '90%', '80%', '85%', '75%'].map((w, i) => (
              <span
                key={w}
                className="skel"
                style={{ width: w, height: i ? 28 : 12, borderRadius: 10 }}
              />
            ))}
          </div>
          <div className="stack">
            <div className="cb-mini-banner">
              <div data-text-style="label-lg">Собеседование в Студии Пиксель</div>
              <div data-text-style="body-sm" className="muted">
                Среда, 15:00
              </div>
            </div>
            <div className="cb-mini-list">
              {(
                [
                  ['Финтех Плюс', 'invited'],
                  ['Облачные системы', 'test_task'],
                  ['ТехноСклад', 'viewed'],
                ] as const
              ).map(([c, s]) => (
                <div key={c} className="row">
                  <span data-text-style="body" style={{ flex: 1 }}>
                    {c}
                  </span>
                  <StageBadge status={s} />
                </div>
              ))}
            </div>
          </div>
        </figure>
        <section id="features" className="split-3" style={{ marginTop: 48 }}>
          {features.map((f) => (
            <div key={f.t} className="stack-12">
              <TileIcon name={f.icon} />
              <h2 data-text-style="title-lg">{f.t}</h2>
              <p data-text-style="body" className="muted">
                {f.s}
              </p>
            </div>
          ))}
        </section>
      </div>
    </div>
  );
}

function Head() {
  const { t } = useT('landing');
  return (
    <header className="cb-land-head">
      <TextLink asChild>
        <Link to="/welcome" className="row cb-home-link">
          <Logo size={32} />
          <span data-text-style="label-lg">Callback</span>
        </Link>
      </TextLink>
      <nav aria-label={t('nav.label')} data-text-style="body-sm" className="cb-land-nav">
        <TextLink
          href="#features"
          onClick={(e) => {
            e.preventDefault();
            document.getElementById('features')?.scrollIntoView({ behavior: 'smooth' });
          }}
        >
          {t('nav.features')}
        </TextLink>
        <TextLink asChild>
          <Link to="/plans">{t('nav.plans')}</Link>
        </TextLink>
        <TextLink asChild>
          <Link to="/help">{t('nav.help')}</Link>
        </TextLink>
      </nav>
      <span className="spacer" />
      <Button size="md" to="/start">
        {t('open')}
      </Button>
    </header>
  );
}

function Letter({ subject, children }: { subject: string; children: ReactNode }) {
  const { t } = useT('landing');
  return (
    <article className="cb-letter">
      <header>
        <Logo size={28} />
        <span data-text-style="body-sm">
          <b data-text-style="label">{t('letters.from')}</b> &lt;hello@callback.app&gt;
        </span>
        <span data-text-style="body-sm" className="muted" style={{ marginLeft: 'auto' }}>
          {subject}
        </span>
      </header>
      <div className="stack-12">{children}</div>
    </article>
  );
}

export function LettersPage() {
  const { t } = useT('landing');
  const date = new Intl.DateTimeFormat('ru-RU', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date());
  return (
    <div className="cb-bare-inner" style={{ maxWidth: 760 }}>
      <TextLink asChild>
        <Link to="/today" className="row cb-home-link">
          <Icon name="back" size="sm" />
          <span data-text-style="body-sm">Callback</span>
        </Link>
      </TextLink>
      <h1 data-text-style="heading-lg" data-page-title tabIndex={-1}>
        {t('letters.title')}
      </h1>
      <p data-text-style="body" className="muted">
        {t('letters.demo')}
      </p>
      <Letter subject={t('letters.code')}>
        <h2 data-text-style="heading-sm">{t('letters.codeTitle')}</h2>
        <div data-text-style="display" style={{ letterSpacing: '0.2em', fontSize: 40 }}>
          482 913
        </div>
        <p data-text-style="body" className="muted">
          {t('letters.codeText')}
        </p>
      </Letter>
      <Letter subject={t('letters.receipt')}>
        <h2 data-text-style="heading-sm">{t('letters.receiptTitle')}</h2>
        <div className="row">
          <span data-text-style="body" style={{ flex: 1 }}>
            {t('letters.receiptItem')}
          </span>
          <span data-text-style="label-lg">790 ₽</span>
        </div>
        <p data-text-style="body-sm" className="muted">
          {t('letters.receiptText', { date })}
        </p>
      </Letter>
      <Letter subject={t('letters.deleted')}>
        <h2 data-text-style="heading-sm">{t('letters.deletedTitle')}</h2>
        <p data-text-style="body">{t('letters.deletedText')}</p>
      </Letter>
    </div>
  );
}
