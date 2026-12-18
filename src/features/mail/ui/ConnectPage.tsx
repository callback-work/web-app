import { useState } from 'react';
import { useNavigate, useSearch } from '@tanstack/react-router';
import { Badge, Button, Card, Field, ListRow, Modal, PageHeader, StatusLine, TileIcon, toast } from '@/shared/ui';
import { useT } from '@/shared/i18n';
import { useFormat } from '@/shared/lib/intl';
import { copyText } from '@/features/events';
import { useConsentGate } from '@/features/onboarding';
import { detect, markChecked, providerName, useMail } from '../model/store';

/** M-01: one field. The way to connect is picked by the domain. */
export function ConnectPage() {
  const { t } = useT('mail');
  const navigate = useNavigate();
  const search = useSearch({ strict: false }) as { forward?: string };
  const saved = useMail((s) => s.address);
  const [address, setAddress] = useState(saved);
  const kind = detect(address);
  const valid = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(address);
  const hint = !address ? t('connect.unknown') : kind === 'gmail' ? t('connect.gmail') : kind === 'outlook' ? t('connect.outlook') : kind === 'forward' ? t('connect.forward') : t('connect.unknown');
  const { gate, dialog } = useConsentGate();
  const go = () => {
    if (!valid) return;
    gate(() => {
      if (kind === 'forward') void navigate({ to: '/mail/connect', search: { forward: address } as never });
      else void navigate({ to: '/mail/consent', search: { address } as never });
    });
  };
  return (
    <div className="stack-24">
      <PageHeader title={t('connect.title')} back="/today" />
      <div className="cb-narrow" style={{ margin: 0 }}>
        <Card gap={20}>
          <form onSubmit={(e) => { e.preventDefault(); go(); }}>
            <Field label={t('connect.address')} type="email" autoComplete="email" inputMode="email" value={address} onChange={(e) => setAddress(e.target.value)}
              hint={address && !valid ? undefined : hint} error={address && !valid ? t('connect.invalid') : undefined} />
          </form>
          <div>
            <ListRow left={<TileIcon name="mail" />} title={t('connect.providers.gmail')} sub={t('connect.providers.gmailText')} right={kind === 'gmail' && valid ? <Badge variant="success">{t('connect.fits')}</Badge> : undefined} />
            <ListRow left={<TileIcon name="mail" />} title={t('connect.providers.outlook')} sub={t('connect.providers.outlookText')} right={kind === 'outlook' ? <Badge variant="success">{t('connect.fits')}</Badge> : undefined} />
            <ListRow left={<TileIcon name="mail" />} title={t('connect.providers.other')} sub={t('connect.providers.otherText')} right={kind === 'forward' ? <Badge variant="success">{t('connect.fits')}</Badge> : undefined} last />
          </div>
          {kind === 'forward' && <StatusLine tone="info">{t('connect.forwardNote')}</StatusLine>}
          <div className="row-wrap" style={{ justifyContent: 'flex-end' }}>
            <Button size="md" kind="ghost" to="/today">{t('common:cancel')}</Button>
            <Button size="md" disabled={!valid} onClick={go}>{kind === 'forward' ? t('connect.setupForward') : t('connect.continue')}</Button>
          </div>
        </Card>
      </div>
      <ForwardDialog from={search.forward} onClose={() => void navigate({ to: '/mail/connect', search: {} as never, replace: true, resetScroll: false })} />
      {dialog}
    </div>
  );
}

/** M-04: forwarding instructions with a rule to copy. */
export function ForwardDialog({ from, onClose }: { from?: string; onClose: () => void }) {
  const { t } = useT('mail');
  const f = useFormat();
  const main = useMail((s) => s.address);
  const lastCheck = useMail((s) => s.lastCheck);
  const steps = t('forward.steps', { returnObjects: true, to: main }) as { t: string; s: string }[];
  return (
    <Modal open={!!from} onClose={onClose} title={t('forward.title', { provider: from ? providerName(from) : '' })} sub={t('forward.sub')} width={600}
      footer={<><Button kind="ghost" size="md" onClick={onClose}>{t('forward.later')}</Button><Button size="md" onClick={() => { markChecked(); toast(t('forward.checked'), { icon: 'mail' }); }}>{t('forward.check')}</Button></>}>
      <ol className="clean-list">
        {steps.map((s, i) => (
          <li key={s.t} className="cb-num-step" data-last={i === steps.length - 1 || undefined}>
            <span data-text-style="label" className="cb-task-n" style={{ background: 'var(--bg)' }}>{i + 1}</span>
            <span><span data-text-style="label-lg" style={{ display: 'block' }}>{s.t}</span><span data-text-style="body-sm" className="muted">{s.s}</span>
              {i === 1 && <span className="row" style={{ marginTop: 8 }}><Button kind="ghost" icon="copy" onClick={async () => { if (await copyText(t('forward.rule'))) toast(t('common:copied'), { icon: 'copy' }); }}>{t('forward.copyRule')}</Button></span>}
            </span>
          </li>
        ))}
      </ol>
      <StatusLine tone="info" icon="clock">{t('forward.waiting', { time: f.time(lastCheck) })}</StatusLine>
    </Modal>
  );
}
