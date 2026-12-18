import { useState } from 'react';
import { useParams } from '@tanstack/react-router';
import {
  Badge,
  Button,
  Card,
  CheckRows,
  Empty,
  InfoRow,
  PageHeader,
  SkeletonRows,
  TextAreaField,
  toast,
} from '@/shared/ui';
import { useT } from '@/shared/i18n';
import { useFormat } from '@/shared/lib/intl';
import type { Application } from '@/shared/model/types';
import { useApplication, useUpdateApplication } from '@/features/tracker/model/useTracker';
import { ProGate } from '@/features/billing/ui/ProGate';
import {
  CHECKS,
  daysLeft,
  estimate,
  planDays,
  questionsFor,
  setTestChecks,
  useTestChecks,
} from '../model/testTask';
import type { AskKey, Size } from '../model/testTask';
import { LetterDialog, TestSubmitDialog } from './EventDialogs';

const SIZE_TONE: Record<Size, 'success' | 'neutral' | 'warning'> = {
  evening: 'success',
  day: 'neutral',
  big: 'warning',
};

export function TestHelpPage() {
  const { id } = useParams({ strict: false }) as { id: string };
  const { t } = useT('events');
  const f = useFormat();
  const app = useApplication(id);
  const a = app.data;
  if (app.isError) {
    return (
      <Empty
        icon="search"
        title={t('tracker:card.notFound.title')}
        text={t('tracker:card.notFound.text')}
        actions={
          <Button size="md" to="/tracker">
            {t('tracker:card.notFound.back')}
          </Button>
        }
      />
    );
  }
  const sub = a
    ? [a.company, a.title, a.testTask?.due && t('test.due', { date: f.day(a.testTask.due) })]
        .filter(Boolean)
        .join(' · ')
    : undefined;
  return (
    <div className="stack-24">
      <PageHeader title={t('testHelp.title')} back={a ? `/tracker/${a.id}` : '/today'} sub={sub} />
      <ProGate feature="test">
        {a ? (
          <Body key={a.id} a={a} />
        ) : (
          <Card>
            <SkeletonRows n={4} avatar={false} />
          </Card>
        )}
      </ProGate>
    </div>
  );
}

function Body({ a }: { a: Application }) {
  const { t } = useT('events');
  const f = useFormat();
  const update = useUpdateApplication();
  const [brief, setBrief] = useState(a.testTask?.brief ?? '');
  const [asks, setAsks] = useState<AskKey[] | null>(null);
  const [letter, setLetter] = useState(false);
  const [send, setSend] = useState(false);
  const checks = useTestChecks(a.id);
  const due = a.testTask?.due;
  const left = daysLeft(due);
  const est = estimate(brief);
  const suggested = questionsFor(brief, est.hours, left);
  const picked = asks ?? suggested;
  const plan = planDays(est.parts, due, {
    read: t('testHelp.plan.read'),
    check: t('testHelp.plan.check'),
  });
  const hours = (n: number) => t('testHelp.hours', { n: f.number(n) });
  const all = [...est.parts.map((p) => `part:${p.text}`), ...CHECKS];
  const done = all.filter((k) => checks.includes(k)).length;
  const dirty = brief.trim() !== (a.testTask?.brief ?? '').trim();
  const draft = t('testHelp.ask.draft', {
    title: a.title,
    list: picked.map((k) => `— ${t(`testHelp.ask.q.${k}`)}`).join('\n'),
  });

  return (
    <>
      <div className="split">
        <Card title={t('testHelp.brief.title')} gap={12}>
          <TextAreaField
            label={t('testHelp.brief.label')}
            hint={t('testHelp.brief.hint')}
            value={brief}
            onChange={(v) => setBrief(v)}
            rows={5}
          />
          {dirty && (
            <div className="row">
              <Button
                kind="ghost"
                loading={update.isPending}
                onClick={() =>
                  update.mutate(
                    { id: a.id, patch: { testTask: { due: due ?? '', brief: brief.trim() } } },
                    { onSuccess: () => toast(t('testHelp.brief.saved')) },
                  )
                }
              >
                {t('common:save')}
              </Button>
            </div>
          )}
        </Card>
        <Card
          title={t('testHelp.size.title')}
          gap={12}
          aside={
            est.parts.length > 0 ? (
              <Badge variant={SIZE_TONE[est.size]}>{t(`testHelp.size.${est.size}`)}</Badge>
            ) : undefined
          }
        >
          {est.parts.length > 0 ? (
            <>
              <div className="row-wrap" style={{ alignItems: 'baseline' }}>
                <span data-text-style="heading-sm">
                  {t('testHelp.size.about', { hours: hours(est.hours) })}
                </span>
                {left !== undefined && (
                  <span data-text-style="body" className="muted">
                    {t('testHelp.size.left', { days: t('common:days', { count: left }) })}
                  </span>
                )}
              </div>
              <div>
                {est.parts.map((p, i) => (
                  <InfoRow
                    key={p.text}
                    icon="list"
                    title={p.text}
                    text={t(`testHelp.kind.${p.kind}`)}
                    right={<span data-text-style="label">{hours(p.hours)}</span>}
                    last={i === est.parts.length - 1}
                  />
                ))}
              </div>
              <p data-text-style="body-sm" className="muted">
                {t(`testHelp.size.note.${est.size}`)}{' '}
                {t('testHelp.size.rough', { overhead: hours(1) })}
              </p>
            </>
          ) : (
            <p data-text-style="body" className="muted">
              {t('testHelp.size.empty')}
            </p>
          )}
        </Card>
      </div>
      <div className="split">
        <Card title={t('testHelp.ask.title')} gap={12}>
          <p data-text-style="body" className="muted">
            {t('testHelp.ask.text')}
          </p>
          <CheckRows<AskKey>
            label={t('testHelp.ask.title')}
            value={picked}
            onChange={(v) => setAsks(v)}
            items={(['format', 'criteria', 'data', 'scope', 'time'] as const).map((k) => ({
              value: k,
              title: t(`testHelp.ask.q.${k}`),
              text:
                suggested.includes(k) && k !== 'format' && k !== 'criteria'
                  ? t(`testHelp.ask.why.${k}`)
                  : undefined,
            }))}
          />
          <div className="row">
            <Button
              kind="ghost"
              icon="mail"
              disabled={picked.length === 0}
              onClick={() => setLetter(true)}
            >
              {t('testHelp.ask.write')}
            </Button>
          </div>
        </Card>
        <Card title={t('testHelp.plan.title')} gap={12}>
          <ol className="clean-list stack-8" style={{ gap: 12 }}>
            {plan.map((d) => (
              <li
                key={d.date ? d.date.toISOString() : 'order'}
                className="stack-8"
                style={{ gap: 4 }}
              >
                <span data-text-style="label">
                  {d.date
                    ? `${f.cap(f.relDays(d.date))} · ${f.dayShort(d.date)}`
                    : t('testHelp.plan.order')}
                </span>
                <ul data-text-style="body" className="prose-list">
                  {d.items.map((x) => (
                    <li key={x}>{x}</li>
                  ))}
                </ul>
              </li>
            ))}
          </ol>
          <p data-text-style="body-sm" className="muted">
            {due ? t('testHelp.plan.note', { n: 3 }) : t('testHelp.plan.noDue')}
          </p>
        </Card>
      </div>
      <Card
        title={t('testHelp.check.title')}
        gap={12}
        aside={
          <span data-text-style="body-sm" className="muted">
            {t('testHelp.check.count', { done, total: all.length })}
          </span>
        }
      >
        <CheckRows<string>
          label={t('testHelp.check.title')}
          value={checks}
          onChange={(v) => setTestChecks(a.id, v)}
          items={[
            ...est.parts.map((p) => ({
              value: `part:${p.text}`,
              title: t('testHelp.check.part', { part: p.text }),
            })),
            ...CHECKS.map((k) => ({
              value: k,
              title: t(`testHelp.check.${k}.title`),
              text: t(`testHelp.check.${k}.text`),
            })),
          ]}
        />
        <div className="row-wrap">
          <Button size="md" icon="mail" onClick={() => setSend(true)}>
            {t('testHelp.check.send')}
          </Button>
          {done < all.length && (
            <span data-text-style="body-sm" className="muted">
              {t('testHelp.check.left', { n: all.length - done })}
            </span>
          )}
        </div>
      </Card>
      {letter && (
        <LetterDialog
          app={a}
          open
          onClose={() => setLetter(false)}
          title={t('testHelp.ask.letterTitle')}
          draft={draft}
        />
      )}
      {send && <TestSubmitDialog app={a} open onClose={() => setSend(false)} />}
    </>
  );
}
