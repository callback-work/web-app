import { useEffect, useRef } from 'react';
import { useNavigate } from '@tanstack/react-router';
import type { TFunction } from 'i18next';
import { BareFrame, Avatar, Bar, Button, Card, Empty, ErrorLine, ListRow, ProgressSteps, StageBadge, StatusLine, toast, toastQueue } from '@/shared/ui';
import { useT } from '@/shared/i18n';
import type { Application } from '@/shared/model/types';
import { useApplications } from '@/features/tracker';
import { COLLECT_TOTAL as TOTAL, collectStore, resumeCollect, startCollect, stopCollect, useCollect } from '../model/collect';

/** The live line of the progress toast. */
function CollectCount() {
  const { t } = useT('mail');
  const n = useCollect((s) => s.n);
  return <>{t('collect.progress', { n, total: TOTAL })}</>;
}

/**
 * F-34: what the collection found. `unsure` is the review queue of letters Callback isn't sure about;
 * `unanswered` are invitations still waiting for the user's reply.
 */
function summary(t: TFunction, apps: Application[]) {
  const unsure = (t('review.letters', { returnObjects: true }) as unknown[]).length;
  const unanswered = apps.filter((a) => !a.archived && a.next?.kind === 'choose_time');
  return { found: apps.filter((a) => a.status !== 'saved').length, unsure, unanswered };
}

let following: { key: string; off: () => void } | null = null;

function unfollow() {
  if (!following) return;
  following.off();
  toastQueue.close(following.key);
  following = null;
}

/** Off the page the collection goes on: a progress toast while it runs, then the result in a toast of its own. */
function followInBackground(t: TFunction, navigate: ReturnType<typeof useNavigate>, apps: Application[]) {
  unfollow();
  const key = toast(t('collect.title'), { tone: 'loading', detail: <CollectCount />, action: { label: t('collect.open'), onClick: () => void navigate({ to: '/mail/collect' }) } });
  const off = collectStore.subscribe(() => {
    const { status } = collectStore.get();
    if (status === 'run') return;
    unfollow();
    if (status === 'done') {
      const s = summary(t, apps);
      const detail = [t('collect.doneText', { n: s.found, q: s.unsure }), s.unanswered.length ? t('collect.unanswered', { count: s.unanswered.length }) : ''].filter(Boolean).join(' ');
      toast(t('collect.doneTitle'), { tone: 'success', detail, action: { label: t('collect.review'), onClick: () => void navigate({ to: '/mail/review' }) } });
    }
    if (status === 'empty') toast(t('collect.empty.title'), { detail: t('collect.empty.text'), action: { label: t('collect.open'), onClick: () => void navigate({ to: '/mail/collect' }) } });
    if (status === 'expired') toast(t('collect.expiredTitle'), { tone: 'error', detail: t('collect.expiredText'), action: { label: t('collect.confirm'), onClick: () => void navigate({ to: '/mail/collect' }) } });
  });
  following = { key, off };
}

/** M-05: collecting 3 months of history. Concrete steps and a counter, first results show up at once. */
export function CollectPage() {
  const { t } = useT('mail');
  const navigate = useNavigate();
  const apps = useApplications();
  const { status: state, n } = useCollect((s) => s);
  const all = apps.data ?? [];
  const s = summary(t, all);
  const latest = useRef({ t, navigate, all });
  latest.current = { t, navigate, all };
  useEffect(() => {
    unfollow();
    const { status } = collectStore.get();
    if (status !== 'run' && status !== 'expired') startCollect();
    return () => {
      const { t, navigate, all } = latest.current;
      if (collectStore.get().status === 'run') followInBackground(t, navigate, all);
    };
  }, []);

  const pct = n / TOTAL;
  const step = state === 'done' ? 4 : pct < 0.15 ? 0 : pct < 0.7 ? 1 : pct < 0.9 ? 2 : 3;
  const steps = (t('collect.steps', { returnObjects: true, n, total: TOTAL }) as string[]);
  const found = (apps.data ?? []).filter((a) => !a.archived).slice(0, Math.max(0, Math.min(9, Math.floor(pct * 12))));

  if (state === 'empty') {
    return <BareFrame><h1 className="sr-only" data-page-title>{t('collect.title')}</h1><Card><Empty icon="mail" title={t('collect.empty.title')} text={t('collect.empty.text')} actions={<>
      <Button size="md" to="/mail/connect">{t('collect.empty.other')}</Button>
      <Button size="md" kind="ghost" to="/tracker" search={{ add: true }}>{t('collect.empty.manual')}</Button>
      <Button size="md" kind="transparent" to="/vacancies" search={{ add: true }}>{t('collect.empty.vacancy')}</Button></>} /></Card></BareFrame>;
  }
  return (
    <BareFrame>
      <h1 data-text-style="heading-lg" data-page-title tabIndex={-1}>{t('collect.title')}</h1>
      {state === 'expired' ? <ErrorLine text={t('collect.expired')} retryLabel={t('collect.confirm')} onRetry={resumeCollect} /> : <p data-text-style="body" className="muted">{t('collect.text')}</p>}
      <Card gap={16}>
        <ProgressSteps steps={steps} current={step} spin={state === 'run'} failed={state === 'expired'} />
        <Bar value={pct * 100} label={t('collect.title')} />
      </Card>
      {state === 'done' && <StatusLine tone="success" icon="check" action={{ label: t('collect.review'), to: '/mail/review' }}>{t('collect.done', { n: s.found, q: s.unsure })}</StatusLine>}
      {state === 'done' && s.unanswered.length > 0 && (
        <StatusLine tone="warning" icon="calendar" action={{ label: t('collect.answer'), to: s.unanswered.length === 1 ? `/tracker/${s.unanswered[0].id}` : '/today' }}>
          {t('collect.unansweredList', { count: s.unanswered.length, list: s.unanswered.map((a) => a.company).join(', ') })}
        </StatusLine>
      )}
      {state === 'stopped' && <StatusLine tone="neutral">{t('collect.stopped')}</StatusLine>}
      {found.length > 0 && (
        <Card title={t('collect.found', { n: found.length })} gap={6}>
          <div>{found.map((a, i) => <ListRow key={a.id} left={<Avatar name={a.company} />} title={a.company} sub={a.title} right={<StageBadge status={a.status} review={a.needsReview} />} last={i === found.length - 1} />)}</div>
        </Card>
      )}
      <div className="row-wrap">
        {state === 'done'
          ? <Button size="md" to="/today">{t('collect.today')}</Button>
          : <><Button size="md" to="/today">{t('collect.background')}</Button>
            {state === 'run' && <Button size="md" kind="transparent" onClick={() => { stopCollect(); toast(t('collect.stopped')); }}>{t('collect.stop')}</Button>}</>}
      </div>
    </BareFrame>
  );
}
