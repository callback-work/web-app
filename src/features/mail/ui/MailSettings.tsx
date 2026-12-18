import { useState } from 'react';
import { Button, Card, Empty, InfoRow, StageBadge, StatusLine, toast } from '@/shared/ui';
import {
  removeRule,
  sentenceOf,
  RULES_VERSION,
  useCorrections,
} from '@/features/tracker/model/corrections';
import { useT } from '@/shared/i18n';
import { useFormat } from '@/shared/lib/intl';
import { useExtension } from '@/features/extension/model/presence';
import { helper, mailErrorCode } from '../model/helper';
import { clearReview } from '../model/review';
import { disconnect, mailboxName, markChecked, setMailStatus, useMail } from '../model/store';
import { HistoryRow, ReviewRow } from './History';

export function MailSettings() {
  const { t } = useT('mail');
  const f = useFormat();
  const ext = useExtension().has('mail');
  const mail = useMail((s) => s);
  const [checking, setChecking] = useState(false);
  if (mail.status === 'none') {
    return (
      <Card title={t('settings.title')}>
        <Empty
          icon="mail"
          title={t('settings.none.title')}
          text={t('settings.none.text')}
          actions={
            <Button size="md" to="/mail/connect">
              {t('settings.none.connect')}
            </Button>
          }
        />
      </Card>
    );
  }
  const check = async () => {
    setChecking(true);
    try {
      const n = await helper.check();
      markChecked();
      if (mail.status === 'expired') {
        setMailStatus('connected');
      }
      toast(n ? t('settings.checkedSome', { count: n }) : t('settings.checkedNone'), {
        icon: 'mail',
      });
    } catch (error) {
      const code = mailErrorCode(error);
      if (code === 'auth') {
        setMailStatus('expired');
      }
      toast(t(`errors.${code}`), { tone: 'error' });
    } finally {
      setChecking(false);
    }
  };
  const off = async () => {
    await disconnect();
    clearReview();
    toast(t('settings.disconnected'), { icon: 'lock' });
  };
  return (
    <>
      {mail.status === 'expired' && (
        <StatusLine tone="warning" action={{ label: t('settings.confirm'), to: '/mail/connect' }}>
          {t('settings.expired', { mailbox: mailboxName(mail.address) })}
        </StatusLine>
      )}
      <Card title={t('settings.title')} gap={8}>
        <div>
          <InfoRow
            icon="mail"
            title={mail.address}
            text={t('settings.readonly', {
              mailbox: mailboxName(mail.address),
              date: f.day(mail.connectedAt ?? new Date()),
            })}
            right={
              <Button
                kind="transparent"
                onClick={() => {
                  void off();
                }}
              >
                {t('settings.disconnect')}
              </Button>
            }
          />
          <HistoryRow />
          <ReviewRow />
          <InfoRow
            icon="clock"
            title={
              mail.lastCheck
                ? t('settings.last', { time: f.time(mail.lastCheck) })
                : t('settings.lastNever')
            }
            text={t('settings.lastText')}
            last
            right={
              ext ? (
                <Button
                  kind="ghost"
                  loading={checking}
                  onClick={() => {
                    void check();
                  }}
                >
                  {checking ? t('settings.checking') : t('settings.checkNow')}
                </Button>
              ) : undefined
            }
          />
        </div>
      </Card>
      <Card title={t('settings.background')} gap={12}>
        {ext ? (
          <p data-text-style="body-sm" className="muted">
            {t('settings.bgText')}
          </p>
        ) : (
          <StatusLine
            tone="info"
            icon="puzzle"
            action={{ label: t('settings.addExt'), to: '/extension' }}
          >
            {t('settings.noExt')}
          </StatusLine>
        )}
      </Card>
      <RulesCard />
    </>
  );
}

function RulesCard() {
  const { t } = useT('mail');
  const f = useFormat();
  const rules = useCorrections().filter((c) => c.quote && c.now !== 'none');
  return (
    <Card
      title={t('settings.rules.title')}
      gap={12}
      aside={
        <span data-text-style="body-sm" className="muted">
          {t('settings.rules.pack', { v: RULES_VERSION })}
        </span>
      }
    >
      <p data-text-style="body-sm" className="muted">
        {t('settings.rules.text')}
      </p>
      {rules.length > 0 ? (
        <div>
          {rules.map((r, i) => (
            <InfoRow
              key={r.at}
              icon="flag"
              title={`«${sentenceOf(r.quote ?? '')}»`}
              text={
                t('settings.rules.from', { company: r.company, date: f.day(r.at) }) +
                (r.shared ? ` · ${t('settings.rules.shared')}` : '')
              }
              last={i === rules.length - 1}
              right={
                <>
                  <StageBadge status={r.now as never} size="sm" />
                  <Button
                    kind="transparent"
                    onClick={() => {
                      removeRule(r.at);
                      toast(t('settings.rules.removed'), { icon: 'trash' });
                    }}
                  >
                    {t('settings.rules.remove')}
                  </Button>
                </>
              }
            />
          ))}
        </div>
      ) : (
        <p data-text-style="body">{t('settings.rules.none')}</p>
      )}
    </Card>
  );
}
