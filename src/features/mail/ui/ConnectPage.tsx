import { useState } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { Button, Card, ErrorLine, Field, Icon, PageHeader, StatusLine, toast } from '@/shared/ui';
import { useT } from '@/shared/i18n';
import { copyText } from '@/features/events';
import { useConsentGate } from '@/features/onboarding';
import { inSample } from '@/features/onboarding/model/store';
import { helper, mailErrorCode, mailErrorDetail, useHelper, type MailErrorCode } from '../model/helper';
import { APP_PASSWORD_URL, connected, mailboxName, providerOf, useMail } from '../model/store';
import { useDownload } from '../model/download';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const ICONS = ['shield', 'eye', 'key', 'lock'] as const;

export function ConnectPage() {
  const { t } = useT('mail');
  const h = useHelper();
  const points = t('connect.points', { returnObjects: true }) as string[];
  return (
    <div className="stack-24">
      <PageHeader title={t('connect.title')} back="/today" />
      <div className="cb-narrow stack-20" style={{ margin: 0 }}>
        <Card gap={16}>
          <p data-text-style="body">{t('connect.lead')}</p>
          <ul className="clean-list stack">
            {points.map((p, i) => <li key={p} className="row" style={{ alignItems: 'flex-start', gap: 12 }}><Icon name={ICONS[i] ?? 'check'} size="md" style={{ marginTop: 3 }} /><span data-text-style="body">{p}</span></li>)}
          </ul>
          <p data-text-style="body-sm" className="muted">{t('connect.modelNote')}</p>
        </Card>
        {inSample
          ? <StatusLine tone="info" icon="info">{t('connect.sample')}</StatusLine>
          : <>
            {h.state === 'noExt' && <StatusLine tone="warning" icon="puzzle" action={{ label: t('connect.ext.action'), to: '/extension' }}>{t('connect.ext.missing')}</StatusLine>}
            {h.state === 'checking' && <StatusLine tone="neutral" busy>{t('connect.helper.checking')}</StatusLine>}
            {(h.state === 'missing' || h.state === 'broken') && <HelperSetup broken={h.state === 'broken'} />}
            {h.state === 'ready' && <LoginCard />}
          </>}
      </div>
    </div>
  );
}

function HelperSetup({ broken }: { broken: boolean }) {
  const { t } = useT('mail');
  const d = useDownload();
  const copy = async () => {
    if (d?.command && await copyText(d.command)) toast(t('common:copied'), { icon: 'copy' });
  };
  return (
    <Card title={t('connect.helper.title')} gap={16}>
      <p data-text-style="body">{t(broken ? 'connect.helper.broken' : 'connect.helper.missing')}</p>
      {d?.command && (
        <>
          <Field label={t(d.os === 'darwin' ? 'connect.helper.mac' : 'connect.helper.linux')} value={d.command} readOnly spellCheck={false} onFocus={(e) => e.currentTarget.select()} />
          <div className="row-wrap">
            <Button size="md" icon="copy" onClick={() => void copy()}>{t('connect.helper.copy')}</Button>
            <Button size="md" kind="transparent" icon="download" href={d.url}>{t('connect.helper.archive')}</Button>
          </div>
        </>
      )}
      {d && !d.command && (
        <>
          <p data-text-style="body-sm" className="muted">{t('connect.helper.windows')}</p>
          <div className="row"><Button size="md" icon="download" href={d.url}>{t('connect.helper.download')}</Button></div>
        </>
      )}
      <StatusLine tone="neutral" busy>{t('connect.helper.waiting')}</StatusLine>
    </Card>
  );
}

function LoginCard() {
  const { t } = useT('mail');
  const navigate = useNavigate();
  const saved = useMail((s) => s.address);
  const [address, setAddress] = useState(saved);
  const [password, setPassword] = useState('');
  const [host, setHost] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ code: MailErrorCode; detail?: string } | null>(null);
  const { gate, dialog } = useConsentGate();
  const clean = address.trim();
  const valid = EMAIL.test(clean);
  const provider = providerOf(clean);
  const needHost = valid && provider === 'other';
  const link = valid ? APP_PASSWORD_URL[provider] : undefined;
  const ready = valid && !!password && provider !== 'outlook' && (!needHost || !!host.trim());

  const login = async () => {
    setBusy(true);
    setError(null);
    try {
      const secret = provider === 'other' ? password : password.replace(/\s+/g, '');
      const r = await helper.login(clean, secret, needHost ? host.trim() : undefined);
      setPassword('');
      connected(r.address);
      void navigate({ to: '/mail/collect' });
    } catch (e) {
      setError({ code: mailErrorCode(e), detail: mailErrorDetail(e) });
    } finally {
      setBusy(false);
    }
  };
  const submit = () => {
    if (ready && !busy) gate(() => void login());
  };

  return (
    <Card title={t('connect.login.title')} gap={20}>
      <form className="stack-20" onSubmit={(e) => { e.preventDefault(); submit(); }}>
        <Field label={t('connect.address')} type="email" autoComplete="email" inputMode="email" value={address} onChange={(e) => { setAddress(e.target.value); setError(null); }}
          error={address && !valid ? t('connect.invalid') : undefined} />
        {valid && <StatusLine tone={provider === 'outlook' ? 'warning' : 'info'} icon={provider === 'outlook' ? 'alert' : 'info'}>{t(`connect.provider.${provider}`)}</StatusLine>}
        {needHost && <Field label={t('connect.host')} hint={t('connect.hostHint')} value={host} autoComplete="off" spellCheck={false} onChange={(e) => setHost(e.target.value)} />}
        {provider !== 'outlook' && (
          <Field label={t('connect.password')} hint={t('connect.passwordHint')} type="password" autoComplete="off" value={password} onChange={(e) => { setPassword(e.target.value); setError(null); }} />
        )}
        {link && <div className="row"><Button kind="ghost" icon="key" href={link}>{t('connect.passwordLink', { mailbox: mailboxName(clean) })}</Button></div>}
        {error && <ErrorLine text={[t(`errors.${error.code}`), error.detail && t('connect.said', { text: error.detail })].filter(Boolean).join(' ')} />}
        <div className="row-wrap" style={{ justifyContent: 'flex-end' }}>
          <Button size="md" kind="ghost" to="/today">{t('common:cancel')}</Button>
          <Button size="md" disabled={!ready} loading={busy} type="submit">{busy ? t('connect.connecting') : t('connect.connect')}</Button>
        </div>
      </form>
      {dialog}
    </Card>
  );
}
