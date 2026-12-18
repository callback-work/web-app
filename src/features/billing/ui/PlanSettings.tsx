import { useState } from 'react';
import { useSearch } from '@tanstack/react-router';
import { Button, Card, InfoRow, StatusLine, toast } from '@/shared/ui';
import { InviteCard } from './InviteCard';
import { useT } from '@/shared/i18n';
import { useFormat, addDays } from '@/shared/lib/intl';
import { setDemo, useDemo } from '@/shared/lib/demo';
import { useApplications } from '@/features/tracker/model/useTracker';
import { FREE_LIMIT, useAdaptation, usedThisMonth } from '@/features/adaptation/model/store';

export function PlanSettings() {
  const { t } = useT('billing');
  const f = useFormat();
  const search = useSearch({ strict: false }) as { paid?: boolean };
  const demo = useDemo();
  const apps = useApplications().data ?? [];
  const used = useAdaptation(usedThisMonth);
  const [cancelled, setCancelled] = useState(false);
  const [other, setOther] = useState(true);
  const active = apps.filter((a) => !a.archived).length;
  const until = addDays(38);
  if (demo.plan === 'free') {
    return (
      <>
        <Card title={t('plan.free')} gap={12}>
          <div>
            <InfoRow icon="check" title={t('plan.freeTracker')} />
            <InfoRow
              icon="check"
              title={t('plan.freeAdapt')}
              text={t('plan.freeAdaptSub', { n: Math.max(0, FREE_LIMIT - used) })}
            />
            <InfoRow
              icon="check"
              title={t('plan.freeMail')}
              text={t('plan.freeMailSub', { n: Math.min(10, active) })}
              last
            />
          </div>
          <div className="row">
            <Button size="md" to="/plans">
              {t('plan.seePlans')}
            </Button>
          </div>
        </Card>
        <InviteCard />
      </>
    );
  }
  return (
    <>
      {search.paid && (
        <StatusLine
          tone="success"
          icon="check"
          action={{ label: t('plan.receipt'), to: '/letters' }}
        >
          {t('plan.paid', { date: f.day(until) })}
        </StatusLine>
      )}
      {demo.screen === 'error' && (
        <StatusLine
          tone="info"
          icon="card"
          action={{ label: t('common:retry'), onClick: () => setDemo({ screen: 'normal' }) }}
        >
          {t('plan.license')}
        </StatusLine>
      )}
      {cancelled && (
        <StatusLine tone="neutral">{t('plan.cancelled', { date: f.day(until) })}</StatusLine>
      )}
      <Card title={t('plan.pro')} gap={14}>
        <div className="row-wrap" style={{ alignItems: 'baseline' }}>
          <span data-text-style="heading-sm">{t('plan.period')}</span>
          <span data-text-style="body" className="muted">
            {t('plan.next', { price: f.rub(790), date: f.day(until) })}
          </span>
        </div>
        <div>
          <InfoRow
            icon="check"
            title={t('plan.unlimited')}
            text={t('plan.unlimitedSub', { n: used })}
          />
          <InfoRow
            icon="check"
            title={t('plan.allStatuses')}
            text={t('plan.allSub', { n: active })}
            last
          />
        </div>
        <div className="row-wrap">
          <Button kind="ghost" to="/plans">
            {t('plan.change')}
          </Button>
          {!cancelled && (
            <Button kind="transparent" onClick={() => setCancelled(true)}>
              {t('plan.cancel')}
            </Button>
          )}
        </div>
      </Card>
      <InviteCard />
      <Card title={t('plan.where')} gap={8}>
        <div>
          <InfoRow
            icon="globe"
            title={navigator.userAgent.includes('Chrome') ? 'Chrome' : 'Browser'}
            text={t('plan.thisBrowser')}
            last={!other}
          />
          {other && (
            <InfoRow
              icon="globe"
              title={t('plan.other')}
              text={t('plan.otherSub')}
              last
              right={
                <Button
                  kind="transparent"
                  onClick={() => {
                    setOther(false);
                    toast(t('plan.disconnected'));
                  }}
                >
                  {t('plan.disconnect')}
                </Button>
              }
            />
          )}
        </div>
      </Card>
      <Card title={t('plan.account')} gap={8}>
        <div>
          <InfoRow
            icon="mail"
            title="v.dodonov@gmail.com"
            text={t('plan.codeLogin')}
            right={
              <Button
                kind="transparent"
                onClick={() => {
                  setDemo({ plan: 'free' });
                  toast(t('plan.loggedOut'));
                }}
              >
                {t('plan.logout')}
              </Button>
            }
          />
          <InfoRow
            icon="doc"
            title={t('plan.receipts')}
            text={t('plan.receiptsSub')}
            right={
              <Button kind="ghost" to="/letters">
                {t('common:open')}
              </Button>
            }
            last
          />
        </div>
        <div className="row">
          <Button kind="negative" to="/settings/privacy" search={{ delete: true }}>
            {t('plan.deleteAccount')}
          </Button>
        </div>
      </Card>
    </>
  );
}
