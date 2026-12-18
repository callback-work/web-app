import { useState } from 'react';
import { useNavigate, useSearch } from '@tanstack/react-router';
import { BareFrame, Button, ErrorLine, Icon } from '@/shared/ui';
import { useT } from '@/shared/i18n';
import { demoStore } from '@/shared/lib/demo';
import { accountName, connected, useMail } from '../model/store';

/** M-02: what Callback will see, before the provider's own window. One button. */
export function ConsentPage() {
  const { t } = useT('mail');
  const navigate = useNavigate();
  const search = useSearch({ strict: false }) as { address?: string; state?: 'denied' };
  const saved = useMail((s) => s.address);
  const [state, setState] = useState<'idle' | 'wait' | 'denied'>(search.state === 'denied' ? 'denied' : 'idle');
  const points = t('consent.points', { returnObjects: true }) as string[];
  const icons = ['eye', 'lock', 'shield'] as const;
  const account = accountName(search.address ?? saved);
  const ms = account === 'Microsoft';
  const go = () => {
    setState('wait');
    setTimeout(() => {
      if (demoStore.get().screen === 'error') { setState('denied'); return; }
      connected(search.address ?? saved);
      void navigate({ to: '/mail/collect' });
    }, 1600);
  };
  return (
    <BareFrame width={560}>
      <span style={{ color: 'var(--label)' }}><Icon name="mail" size="xl" /></span>
      <h1 data-text-style="heading-lg" data-page-title tabIndex={-1}>{t('consent.title')}</h1>
      <ul className="clean-list stack">
        {points.map((p, i) => <li key={p} className="row" style={{ alignItems: 'flex-start', gap: 12 }}><Icon name={icons[i]} size="md" style={{ marginTop: 3 }} /><span data-text-style="body">{p}</span></li>)}
      </ul>
      {state === 'denied' && <ErrorLine text={t(ms ? 'consent.deniedMicrosoft' : 'consent.denied')} onRetry={go} retryLabel={t('consent.retry')} />}
      <div className="row-wrap">
        {state === 'denied'
          ? <Button size="md" kind="transparent" to="/today">{t('consent.without')}</Button>
          : <Button size="md" onClick={go} loading={state === 'wait'}>{state === 'wait' ? t('consent.wait', { account }) : t('consent.continue')}</Button>}
      </div>
      <p data-text-style="body-sm" className="muted">{t(ms ? 'consent.noteMicrosoft' : 'consent.note')}</p>
    </BareFrame>
  );
}
