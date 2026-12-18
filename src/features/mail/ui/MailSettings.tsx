import { useState } from 'react';
import { Button, Card, Empty, InfoRow, StageBadge, StatusLine, SwitchRow, toast } from '@/shared/ui';
import { removeRule, sentenceOf, RULES_VERSION, useCorrections } from '@/features/tracker/model/corrections';
import { useT } from '@/shared/i18n';
import { useFormat } from '@/shared/lib/intl';
import { useDemo } from '@/shared/lib/demo';
import { mailboxName, markChecked, revoke, setBackground, useMail } from '../model/store';

/** N-01: the connected mailbox, the last check and background checking. */
export function MailSettings() {
  const { t } = useT('mail');
  const f = useFormat();
  const status = useMail((s) => s.status);
  const ext = useDemo((s) => s.extension);
  const mail = useMail((s) => s);
  const [checking, setChecking] = useState(false);
  if (status === 'none') {
    return <Card title={t('settings.title')}><Empty icon="mail" title={t('settings.none.title')} text={t('settings.none.text')} actions={<Button size="md" to="/mail/connect">{t('settings.none.connect')}</Button>} /></Card>;
  }
  const check = () => { setChecking(true); setTimeout(() => { setChecking(false); markChecked(); toast(t('settings.checkedNone'), { icon: 'mail' }); }, 1200); };
  return (
    <>
      {status === 'expired' && <StatusLine tone="warning" action={{ label: t('settings.confirm'), to: '/mail/consent' }}>{t('settings.expired', { mailbox: mailboxName(mail.address) })}</StatusLine>}
      <Card title={t('settings.title')} gap={8}>
        <div>
          <InfoRow icon="mail" title={mail.address} text={t('settings.readonly', { mailbox: mailboxName(mail.address), date: f.day(mail.connectedAt ?? new Date()) })}
            right={<Button kind="transparent" onClick={() => { revoke(); toast(t('settings.revoked'), { icon: 'lock' }); }}>{t('settings.revoke')}</Button>} />
          <InfoRow icon="clock" title={t('settings.last', { time: f.time(mail.lastCheck) })} text={t('settings.lastText')} last
            right={<Button kind="ghost" loading={checking} onClick={check}>{checking ? t('settings.checking') : t('settings.checkNow')}</Button>} />
        </div>
      </Card>
      <Card title={t('settings.background')} gap={12}>
        {ext
          ? <SwitchRow label={t('settings.bgSwitch')} description={t('settings.bgText')} checked={mail.background} onChange={setBackground} />
          : <StatusLine tone="info" icon="puzzle" action={{ label: t('settings.addExt'), to: '/extension' }}>{t('settings.noExt')}</StatusLine>}
      </Card>
      <RulesCard />
      <Card title={t('settings.other')} gap={12}>
        <p data-text-style="body-sm" className="muted">{t('settings.otherText')}</p>
        <div className="row"><Button kind="ghost" to="/mail/connect" search={{ forward: 'name@yandex.ru' }}>{t('settings.howForward')}</Button></div>
      </Card>
    </>
  );
}

/** F-38: the user's own parsing rules, born from their corrections, and the shared pack version. */
function RulesCard() {
  const { t } = useT('mail');
  const f = useFormat();
  const rules = useCorrections().filter((c) => c.quote && c.now !== 'none');
  return (
    <Card title={t('settings.rules.title')} gap={12} aside={<span data-text-style="body-sm" className="muted">{t('settings.rules.pack', { v: RULES_VERSION })}</span>}>
      <p data-text-style="body-sm" className="muted">{t('settings.rules.text')}</p>
      {rules.length ? <div>{rules.map((r, i) => (
        <InfoRow key={r.at} icon="flag" title={`«${sentenceOf(r.quote!)}»`} text={t('settings.rules.from', { company: r.company, date: f.day(r.at) }) + (r.shared ? ` · ${t('settings.rules.shared')}` : '')}
          last={i === rules.length - 1} right={<><StageBadge status={r.now as never} size="sm" /><Button kind="transparent" onClick={() => { removeRule(r.at); toast(t('settings.rules.removed'), { icon: 'trash' }); }}>{t('settings.rules.remove')}</Button></>} />
      ))}</div> : <p data-text-style="body">{t('settings.rules.none')}</p>}
    </Card>
  );
}
