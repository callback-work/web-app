import { useEffect, useEffectEvent } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { useQueryClient } from '@tanstack/react-query';
import type { TFunction } from 'i18next';
import {
  BareFrame,
  Avatar,
  Bar,
  Button,
  Card,
  Empty,
  ErrorLine,
  ListRow,
  ProgressSteps,
  StageBadge,
  StatusLine,
  toast,
  toastQueue,
} from '@/shared/ui';
import { useT } from '@/shared/i18n';
import type { Application } from '@/shared/model/types';
import { trackerKeys, useApplications } from '@/features/tracker/model/useTracker';
import {
  collectHistory,
  collectStore,
  resumeCollect,
  stopCollect,
  useCollect,
} from '../model/collect';
import type { CollectState } from '../model/collect';
import { modelReady } from '../model/classify';
import { mailStore, useMail } from '../model/store';
import { useFormat } from '@/shared/lib/intl';

function progressText(t: TFunction, s: Pick<CollectState, 'read' | 'total'>) {
  if (!s.total && !s.read) {
    return t('collect.searching');
  }
  return s.total
    ? t('collect.progress', { n: s.read, total: s.total })
    : t('collect.progressNoTotal', { n: s.read });
}

function CollectCount() {
  const { t } = useT('mail');
  const read = useCollect((s) => s.read);
  const total = useCollect((s) => s.total);
  return <>{progressText(t, { read, total })}</>;
}

const unansweredOf = (apps: Application[]) =>
  apps.filter((a) => !a.archived && a.next?.kind === 'choose_time');

let following: { key: string; off: () => void } | null = null;

function unfollow() {
  if (!following) {
    return;
  }
  following.off();
  toastQueue.close(following.key);
  following = null;
}

function followInBackground(t: TFunction, navigate: ReturnType<typeof useNavigate>) {
  unfollow();
  const open = {
    label: t('collect.open'),
    onClick: () => {
      void navigate({ to: '/mail/collect' });
    },
  };
  const key = toast(t('collect.title'), {
    tone: 'loading',
    detail: <CollectCount />,
    action: open,
  });
  const off = collectStore.subscribe(() => {
    const s = collectStore.get();
    if (s.status === 'run') {
      return;
    }
    unfollow();
    if (s.status === 'done') {
      toast(t('collect.doneTitle'), {
        tone: 'success',
        detail: t('collect.doneText', { n: s.apps.length, q: s.review }),
        action: s.review
          ? {
              label: t('collect.review'),
              onClick: () => {
                void navigate({ to: '/mail/review' });
              },
            }
          : open,
      });
    }
    if (s.status === 'empty') {
      toast(t('collect.empty.title'), { detail: t('collect.empty.text'), action: open });
    }
    if (s.status === 'failed') {
      toast(t('collect.failedTitle'), {
        tone: 'error',
        detail: t(`errors.${s.error ?? 'internal'}`),
        action: open,
      });
    }
  });
  following = { key, off };
}

export function CollectPage() {
  const { t } = useT('mail');
  const navigate = useNavigate();
  const apps = useApplications();
  const mail = useMail((s) => s.status);
  const historyAt = useMail((s) => (s.history === 'done' ? s.historyAt : undefined));
  const f = useFormat();
  const s = useCollect((x) => x);
  const qc = useQueryClient();
  const all = apps.data ?? [];
  const start = useEffectEvent(() => {
    unfollow();
    const { status } = collectStore.get();
    if (mail !== 'none' && status === 'idle' && mailStore.get().history !== 'done') {
      collectHistory();
    }
  });
  const follow = useEffectEvent(() => {
    if (collectStore.get().status === 'run') {
      followInBackground(t, navigate);
    }
  });
  useEffect(() => {
    start();
    return () => follow();
  }, []);
  useEffect(() => {
    if (s.apps.length > 0) {
      void qc.invalidateQueries({ queryKey: trackerKeys.all });
    }
  }, [s.apps.length, qc]);

  if (mail === 'none') {
    return (
      <BareFrame>
        <h1 className="sr-only" data-page-title>
          {t('collect.title')}
        </h1>
        <Card>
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
      </BareFrame>
    );
  }
  if (s.status === 'idle' && historyAt) {
    return (
      <BareFrame>
        <h1 data-text-style="heading-lg" data-page-title tabIndex={-1}>
          {t('collect.doneTitle')}
        </h1>
        <StatusLine tone="success" icon="check">
          {t('collect.already', { date: f.day(historyAt) })}
        </StatusLine>
        <p data-text-style="body" className="muted">
          {t('collect.alreadyText')}
        </p>
        <div className="row">
          <Button size="md" to="/today">
            {t('collect.today')}
          </Button>
        </div>
      </BareFrame>
    );
  }
  if (s.status === 'empty') {
    return (
      <BareFrame>
        <h1 className="sr-only" data-page-title>
          {t('collect.title')}
        </h1>
        <Card>
          <Empty
            icon="mail"
            title={t('collect.empty.title')}
            text={t('collect.empty.text')}
            actions={
              <>
                <Button size="md" to="/mail/connect">
                  {t('collect.empty.other')}
                </Button>
                <Button size="md" kind="ghost" to="/tracker" search={{ add: true }}>
                  {t('collect.empty.manual')}
                </Button>
                <Button size="md" kind="transparent" to="/vacancies" search={{ add: true }}>
                  {t('collect.empty.vacancy')}
                </Button>
              </>
            }
          />
        </Card>
      </BareFrame>
    );
  }

  const finished = s.status === 'done' || s.status === 'stopped';
  const pct = finished ? 1 : s.total ? s.read / s.total : 0;
  const step = finished ? 3 : s.read === 0 ? 0 : pct < 0.95 ? 1 : 2;
  const steps = t('collect.steps', { returnObjects: true }) as string[];
  const found = all.filter((a) => s.apps.includes(a.id)).slice(0, 12);
  const unanswered = unansweredOf(all.filter((a) => s.apps.includes(a.id)));

  const onRetry =
    s.error === 'auth'
      ? () => {
          void navigate({ to: '/mail/connect' });
        }
      : resumeCollect;
  return (
    <BareFrame>
      <h1 data-text-style="heading-lg" data-page-title tabIndex={-1}>
        {t('collect.title')}
      </h1>
      {s.status === 'failed' ? (
        <ErrorLine
          text={t(`errors.${s.error ?? 'internal'}`)}
          retryLabel={t('collect.retry')}
          onRetry={onRetry}
        />
      ) : (
        <p data-text-style="body" className="muted">
          {t('collect.text')}
        </p>
      )}
      {!modelReady() && (
        <StatusLine
          tone="info"
          icon="cpu"
          action={{ label: t('collect.modelAction'), to: '/settings/models' }}
        >
          {t('collect.noModel')}
        </StatusLine>
      )}
      <Card gap={16}>
        <ProgressSteps
          steps={steps}
          current={step}
          spin={s.status === 'run'}
          failed={s.status === 'failed'}
        />
        <Bar value={pct * 100} label={t('collect.title')} />
        <p data-text-style="body-sm" className="muted" aria-live="polite">
          {progressText(t, s)}
        </p>
      </Card>
      {s.status === 'done' && (
        <StatusLine
          tone="success"
          icon="check"
          action={s.review ? { label: t('collect.review'), to: '/mail/review' } : undefined}
        >
          {t('collect.done', { n: s.apps.length, q: s.review })}
        </StatusLine>
      )}
      {s.status === 'done' && unanswered.length > 0 && (
        <StatusLine
          tone="warning"
          icon="calendar"
          action={{
            label: t('collect.answer'),
            to: unanswered.length === 1 ? `/tracker/${unanswered[0].id}` : '/today',
          }}
        >
          {t('collect.unansweredList', {
            count: unanswered.length,
            list: unanswered.map((a) => a.company).join(', '),
          })}
        </StatusLine>
      )}
      {s.status === 'stopped' && <StatusLine tone="neutral">{t('collect.stopped')}</StatusLine>}
      {found.length > 0 && (
        <Card title={t('collect.found', { n: s.apps.length })} gap={6}>
          <div>
            {found.map((a, i) => (
              <ListRow
                key={a.id}
                to={`/tracker/${a.id}`}
                left={<Avatar name={a.company} />}
                title={a.company}
                sub={a.title}
                right={<StageBadge status={a.status} review={a.needsReview} />}
                last={i === found.length - 1}
              />
            ))}
          </div>
        </Card>
      )}
      <div className="row-wrap">
        {s.status === 'run' ? (
          <>
            <Button size="md" to="/today">
              {t('collect.background')}
            </Button>
            <Button
              size="md"
              kind="transparent"
              onClick={() => {
                stopCollect();
                toast(t('collect.stopping'));
              }}
            >
              {t('collect.stop')}
            </Button>
          </>
        ) : (
          <Button size="md" to="/today">
            {t('collect.today')}
          </Button>
        )}
      </div>
    </BareFrame>
  );
}
