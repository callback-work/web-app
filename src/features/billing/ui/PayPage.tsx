import { useState } from 'react';
import { useNavigate, useSearch } from '@tanstack/react-router';
import { BareFrame, Button, Card, Field, MonthInput, StatusLine } from '@/shared/ui';
import { useT } from '@/shared/i18n';
import { useFormat, addDays } from '@/shared/lib/intl';
import { setDemo } from '@/shared/lib/demo';

const PRICE: Record<string, number> = { month: 790, quarter: 1690, week: 299, pack: 390 };

export function PayPage() {
  const { t } = useT('billing');
  const f = useFormat();
  const navigate = useNavigate();
  const { plan = 'month' } = useSearch({ strict: false }) as { plan?: string };
  const [card, setCard] = useState('');
  const [exp, setExp] = useState('');
  const [cvc, setCvc] = useState('');
  const [state, setState] = useState<'idle' | 'checking' | 'declined'>('idle');
  const digits = card.replaceAll(/\D/g, '');
  const price = PRICE[plan] ?? 790;
  const pay = () => {
    if (digits.length < 16) {
      return;
    }
    setState('checking');
    setTimeout(() => {
      if (digits.startsWith('4000')) {
        setState('declined');
        return;
      }
      setDemo({ plan: 'pro' });
      void navigate({ to: '/settings/plan', search: { paid: true } });
    }, 1500);
  };
  const fmt = (v: string) =>
    v
      .replaceAll(/\D/g, '')
      .slice(0, 16)
      .replaceAll(/(\d{4})(?=\d)/g, '$1 ');
  return (
    <BareFrame width={480} home="/settings/plan">
      <h1 className="sr-only" data-page-title>
        {t('pay.item')}
      </h1>
      <p data-text-style="body-sm" className="muted">
        {t('pay.service')}
      </p>
      <StatusLine tone="info">{t('pay.demo')}</StatusLine>
      <Card gap={8}>
        <div className="row">
          <span data-text-style="body" style={{ flex: 1 }}>
            {t('pay.item')}
          </span>
          <span data-text-style="label-lg">{f.rub(price)}</span>
        </div>
        {plan === 'month' && (
          <div data-text-style="body-sm" className="muted">
            {t('pay.trial', { date: f.day(addDays(7)) })}
          </div>
        )}
      </Card>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          pay();
        }}
      >
        <Field
          label={t('pay.card')}
          inputMode="numeric"
          autoComplete="off"
          placeholder="0000 0000 0000 0000"
          value={card}
          onChange={(e) => setCard(fmt(e.target.value))}
          hint={t('pay.declinedHint')}
        />
        <div className="split split-even">
          <MonthInput
            label={t('pay.exp')}
            placeholder={t('pay.expPh')}
            value={exp}
            onChange={(v) => setExp(v)}
            min={new Date().toISOString().slice(0, 10)}
          />
          <Field
            label={t('pay.cvc')}
            inputMode="numeric"
            autoComplete="off"
            placeholder={t('pay.cvcPh')}
            value={cvc}
            onChange={(e) => setCvc(e.target.value.replaceAll(/\D/g, '').slice(0, 3))}
            type="password"
          />
        </div>
        {state === 'checking' && (
          <StatusLine tone="info" icon="refresh">
            {t('pay.checking')}
          </StatusLine>
        )}
        {state === 'declined' && (
          <StatusLine
            tone="error"
            action={{ label: t('pay.again'), onClick: () => setState('idle') }}
          >
            {t('pay.declined')}
          </StatusLine>
        )}
        <Button
          size="md"
          icon="lock"
          type="submit"
          fullWidth
          disabled={digits.length < 16}
          loading={state === 'checking'}
        >
          {t('pay.pay', { price: f.rub(price) })}
        </Button>
      </form>
      <div className="row">
        <Button kind="transparent" icon="back" to="/plans">
          {t('pay.back')}
        </Button>
      </div>
    </BareFrame>
  );
}
