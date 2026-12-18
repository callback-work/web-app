import { useState } from 'react';
import { useNavigate, useSearch } from '@tanstack/react-router';
import { Badge, Button, Card, ErrorLine, PageHeader, RadioInput, toast } from '@/shared/ui';
import { useT } from '@/shared/i18n';
import { useFormat } from '@/shared/lib/intl';
import { setDemo, useDemo } from '@/shared/lib/demo';
import { LoginDialog } from './LoginDialog';

type PlanId = 'month' | 'quarter' | 'week' | 'pack';
interface PlanCopy {
  title: string;
  price: number;
  unit: string;
  perks: string[];
  tag?: string;
}

export function PlansPage() {
  const { t } = useT('billing');
  const f = useFormat();
  const navigate = useNavigate();
  const search = useSearch({ strict: false }) as { login?: boolean };
  const screen = useDemo((s) => s.screen);
  const [plan, setPlan] = useState<PlanId>('month');
  const ids: PlanId[] = ['month', 'quarter', 'week', 'pack'];
  const p = (id: PlanId) => t(`plans.${id}`, { returnObjects: true }) as PlanCopy;
  const offline = screen === 'offline';
  return (
    <div className="stack-24">
      <PageHeader title={t('plans.title')} sub={t('plans.sub')} back />
      {offline && <ErrorLine text={t('plans.offline')} />}
      <div role="radiogroup" aria-label={t('plans.label')} className="cb-plans">
        {ids.map((id) => {
          const c = p(id);
          return (
            <label key={id} className="cb-plan" data-on={plan === id || undefined}>
              <span className="cb-plan-head">
                <RadioInput
                  name="plan"
                  value={id}
                  checked={plan === id}
                  onChange={() => setPlan(id)}
                />
                <span data-text-style="title-lg">{c.title}</span>
              </span>
              <span>
                <span data-text-style="heading-sm">{f.rub(c.price)}</span>{' '}
                <span data-text-style="body-sm" className="muted">
                  {c.unit}
                </span>
              </span>
              {c.tag && (
                <span>
                  <Badge>{c.tag}</Badge>
                </span>
              )}
              <ul data-text-style="body-sm" className="muted prose-list">
                {c.perks.map((x) => (
                  <li key={x}>{x}</li>
                ))}
              </ul>
            </label>
          );
        })}
      </div>
      <Card gap={8}>
        <p data-text-style="body-sm" className="muted">
          {t('plans.free')}
        </p>
        <p data-text-style="body-sm" className="muted">
          {t('plans.note')} {t('plans.already')}
        </p>
      </Card>
      <div className="row-wrap" style={{ justifyContent: 'flex-end' }}>
        <Button
          size="md"
          kind="transparent"
          onClick={() => {
            void navigate({ to: '/plans', search: { login: true }, resetScroll: false });
          }}
        >
          {t('plans.login')}
        </Button>
        <Button
          size="md"
          kind="transparent"
          onClick={() => {
            void navigate({ to: '/today' });
          }}
        >
          {t('plans.wait')}
        </Button>
        {plan === 'month' ? (
          <Button
            size="md"
            disabled={offline}
            onClick={() => {
              setDemo({ plan: 'pro' });
              toast(t('plans.trialOn'), { tone: 'success' });
              void navigate({ to: '/settings/plan' });
            }}
          >
            {t('plans.trial')}
          </Button>
        ) : (
          <Button size="md" disabled={offline} to="/pay" search={{ plan }}>
            {t('plans.buy', { price: f.rub(p(plan).price) })}
          </Button>
        )}
      </div>
      <LoginDialog
        open={Boolean(search.login)}
        onClose={() => {
          void navigate({ to: '/plans', search: {}, replace: true, resetScroll: false });
        }}
      />
    </div>
  );
}
