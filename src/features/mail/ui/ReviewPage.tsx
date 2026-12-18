import { useState } from 'react';
import type { TFunction } from 'i18next';
import {
  Avatar,
  BareFrame,
  Button,
  Card,
  Empty,
  SelectField,
  StageBadge,
  toast,
} from '@/shared/ui';
import { useT } from '@/shared/i18n';
import type { AppStatus } from '@/shared/model/types';
import { useStatusFromMail } from '@/features/tracker/model/useTracker';
import { reportMistake, ruleFor } from '@/features/tracker/model/corrections';
import { useFormat } from '@/shared/lib/intl';
import { removeReview, useReview } from '../model/review';
import { OpenLetterButton } from './LetterView';

const CHOICES = ['viewed', 'test_task', 'invited', 'interview', 'offer', 'rejected'] as const;

const statusToast = (t: TFunction, status: AppStatus, company: string) =>
  toast(t('tracker:toast.status'), {
    tone: 'success',
    badge: <StageBadge status={status} />,
    detail: company,
  });

export function ReviewPage() {
  const { t } = useT('mail');
  const f = useFormat();
  const items = useReview();
  const [total, setTotal] = useState(() => items.length);
  if (items.length > total) {
    setTotal(items.length);
  }
  const [setting, setSetting] = useState(false);
  const [status, setStatus] = useState<AppStatus>('viewed');
  const save = useStatusFromMail();
  if (items.length === 0) {
    return (
      <BareFrame>
        <h1 className="sr-only" data-page-title>
          {t('review.title')}
        </h1>
        <Card>
          <Empty
            icon="check"
            title={t('review.done.title')}
            text={t('review.done.text')}
            actions={
              <Button size="md" to="/today">
                {t('review.done.go')}
              </Button>
            }
          />
        </Card>
      </BareFrame>
    );
  }
  const raw = items[0];
  const rule = ruleFor(raw.quote);
  const l = rule ? { ...raw, status: rule.now } : raw;
  const next = () => {
    setSetting(false);
    removeReview(l.id);
  };
  const apply = (s: AppStatus) => {
    if (s !== l.status) {
      reportMistake({ company: l.company, was: l.status, now: s, quote: l.quote, shared: false });
    }
    save.mutate(
      {
        company: l.company,
        from: l.from,
        status: s,
        quote: l.quote,
        title: l.role || t('review.noRole'),
        letterId: l.letterId,
        checked: true,
      },
      {
        onSuccess: () => {
          statusToast(t, s, l.company);
          next();
        },
      },
    );
  };
  const onNotJob = () => {
    reportMistake({
      company: l.company,
      was: l.status,
      now: 'none',
      quote: l.quote,
      shared: false,
    });
    next();
  };
  return (
    <BareFrame>
      <div className="row" style={{ alignItems: 'baseline' }}>
        <h1 data-text-style="heading-lg" style={{ flex: 1 }} data-page-title tabIndex={-1}>
          {t('review.title')}
        </h1>
        <span data-text-style="body-sm" className="muted" aria-live="polite">
          {t('review.counter', {
            n: Math.max(1, total - items.length + 1),
            total: Math.max(total, items.length),
          })}
        </span>
      </div>
      <p data-text-style="body" className="muted">
        {t('review.text')}
      </p>
      <Card gap={16} key={l.id}>
        <div className="row" style={{ gap: 12 }}>
          <Avatar name={l.company} />
          <div style={{ flex: 1 }}>
            <div data-text-style="label-lg">{l.company}</div>
            <div data-text-style="body-sm" className="muted">
              {[l.from, l.date && f.day(l.date)].filter(Boolean).join(' · ')}
            </div>
          </div>
        </div>
        {l.subject && l.subject !== l.quote && <p data-text-style="label">{l.subject}</p>}
        <blockquote data-text-style="body" className="cb-quote" style={{ color: 'var(--label)' }}>
          {l.quote}
        </blockquote>
        <div className="row">
          <span data-text-style="body">{t('review.understood')}</span>
          <StageBadge status={l.status} size="sm" />
        </div>
        {rule && (
          <p data-text-style="body-sm" className="muted">
            {t('review.byRule', { date: f.day(rule.at) })}
          </p>
        )}
        {setting && (
          <SelectField<AppStatus>
            label={t('review.status')}
            value={status}
            onChange={(v) => setStatus(v)}
            options={CHOICES.map((s) => ({ value: s, label: t(`common:stage.${s}`) }))}
          />
        )}
        <div className="row-wrap">
          {setting ? (
            <Button size="md" loading={save.isPending} onClick={() => apply(status)}>
              {t('review.apply')}
            </Button>
          ) : (
            <>
              <Button
                size="md"
                icon="check"
                loading={save.isPending}
                onClick={() => apply(l.status)}
              >
                {t('review.right')}
              </Button>
              <Button
                size="md"
                kind="ghost"
                onClick={() => {
                  setStatus(l.status);
                  setSetting(true);
                }}
              >
                {t('review.set')}
              </Button>
              <Button size="md" kind="transparent" onClick={onNotJob}>
                {t('review.notJob')}
              </Button>
              <OpenLetterButton id={l.letterId} size="md" />
            </>
          )}
        </div>
      </Card>
      <div className="row">
        <Button size="md" kind="transparent" to="/today">
          {t('review.later')}
        </Button>
      </div>
    </BareFrame>
  );
}
