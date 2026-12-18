import { useState } from 'react';
import { useNavigate, useSearch } from '@tanstack/react-router';
import { Badge, BareFrame, Button, Card, StatusLine } from '@/shared/ui';
import { useT } from '@/shared/i18n';
import { useDemo } from '@/shared/lib/demo';
import { useOnline } from '@/shared/lib/media';
import { BackupDialog } from '@/features/privacy/ui/BackupDialog';
import { startSample, useOnboarding } from '../model/store';
import { ConsentDialog } from './ConsentDialog';

type Next = { to: string; search?: Record<string, unknown> } | 'sample';

export function StartPage() {
  const { t } = useT('onboarding');
  const navigate = useNavigate();
  const search = useSearch({ strict: false }) as { restore?: boolean; consent?: boolean };
  const consent = useOnboarding((s) => s.consent);
  const online = useOnline();
  const screen = useDemo((s) => s.screen);
  const offline = !online || screen === 'offline';
  const [ask, setAsk] = useState<Next | null>(search.consent ? { to: '/mail/connect' } : null);
  const [restore, setRestore] = useState(false);
  const go = (next: Next) => {
    if (next === 'sample') {
      startSample();
      return;
    }
    void navigate({ to: next.to, search: next.search as never });
  };
  const start = (next: Next) => (consent || next === 'sample' ? go(next) : setAsk(next));
  return (
    <BareFrame width={880} home="/welcome">
      {search.restore && (
        <Card title={t('start.restore.title')} tint="amber" gap={12}>
          <p data-text-style="body" className="muted">
            {t('start.restore.text')}
          </p>
          <div className="row">
            <Button icon="upload" onClick={() => setRestore(true)}>
              {t('start.restore.action')}
            </Button>
          </div>
        </Card>
      )}
      {offline && (
        <StatusLine tone="warning" icon="wifi">
          {t('start.offline')}
        </StatusLine>
      )}
      <h1 data-text-style="heading-lg" data-page-title tabIndex={-1}>
        {t('start.title')}
      </h1>
      <div className="split split-even">
        <Card title={t('start.mail.title')} tint="white" gap={14}>
          <p data-text-style="body" className="muted">
            {t('start.mail.text')}
          </p>
          <span>
            <Badge>{t('start.mail.tag')}</Badge>
          </span>
          <div className="row">
            <Button size="md" disabled={offline} onClick={() => start({ to: '/mail/connect' })}>
              {t('start.mail.action')}
            </Button>
          </div>
        </Card>
        <Card title={t('start.resume.title')} tint="white" gap={14}>
          <p data-text-style="body" className="muted">
            {t('start.resume.text')}
          </p>
          <div className="row">
            <Button
              size="md"
              kind="ghost"
              onClick={() => start({ to: '/resumes', search: { add: true } })}
            >
              {t('start.resume.action')}
            </Button>
          </div>
        </Card>
      </div>
      <div className="row">
        <Button size="md" kind="transparent" icon="eye" onClick={() => go('sample')}>
          {t('start.sample')}
        </Button>
      </div>
      <ConsentDialog
        open={!!ask}
        onClose={() => setAsk(null)}
        onSample={() => {
          setAsk(null);
          go('sample');
        }}
        onAccept={() => {
          const n = ask;
          setAsk(null);
          if (n) {
            go(n);
          }
        }}
      />
      <BackupDialog open={restore} initial="restore" onClose={() => setRestore(false)} />
    </BareFrame>
  );
}
