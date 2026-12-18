import { useState } from 'react';
import { useNavigate } from '@tanstack/react-router';
import {
  Button,
  Card,
  ComboField,
  DateInput,
  NumberInput,
  StageBadge,
  StatusLine,
  toast,
} from '@/shared/ui';
import { addDays } from '@/shared/lib/intl';
import { useT } from '@/shared/i18n';
import { useFormat } from '@/shared/lib/intl';
import { useDebounced } from '@/shared/lib/debounce';
import type { Application } from '@/shared/model/types';
import {
  useApplications,
  useChangeStatus,
  useResolveReview,
  useUpdateApplication,
} from '@/features/tracker/model/useTracker';
import { OpenLetterButton } from '@/features/mail/ui/LetterView';
import { LetterDialog } from './EventDialogs';

export function TestTaskBlock({ app }: { app: Application }) {
  const { t } = useT('events');
  const f = useFormat();
  const update = useUpdateApplication();
  const [due, setDue] = useState('');
  const letterId = [...app.history]
    .reverse()
    .find((e) => e.source === 'mail' && e.status === 'test_task')?.letterId;
  const task = app.testTask;
  if (!task?.due) {
    return (
      <Card title={t('test.noDue')} gap={14}>
        <p data-text-style="body-sm" className="muted">
          {t('test.noDueText')}
        </p>
        <div className="row-wrap" style={{ alignItems: 'flex-end' }}>
          <DateInput
            label={t('test.setDue')}
            value={due}
            onChange={setDue}
            min={new Date().toISOString().slice(0, 10)}
          />
          <Button
            kind="ghost"
            size="md"
            disabled={!due}
            onClick={() =>
              update.mutate({
                id: app.id,
                patch: {
                  testTask: { brief: task?.brief ?? '', due: new Date(due).toISOString() },
                  next: { kind: 'test', due: new Date(due).toISOString() },
                },
              })
            }
          >
            {t('common:save')}
          </Button>
        </div>
      </Card>
    );
  }
  const left = Math.max(0, Math.ceil((new Date(task.due).getTime() - Date.now()) / 86_400_000));
  return (
    <Card title={t('test.title')} tint="amber" gap={14}>
      <div className="row-wrap">
        <StageBadge status="test_task" />
        <span data-text-style="body">{t('test.due', { date: f.dayLong(task.due) })}</span>
      </div>
      <p data-text-style="body-sm" className="muted">
        {t('test.left', { days: t('common:days', { count: left }), brief: task.brief })}
      </p>
      <div className="row-wrap">
        <Button kind="ghost" icon="list" to={`/test/${app.id}`}>
          {t('testHelp.open')}
        </Button>
        <Button
          kind="ghost"
          icon="check"
          loading={update.isPending}
          onClick={() =>
            update.mutate(
              { id: app.id, patch: { next: { kind: 'wait' } } },
              { onSuccess: () => toast(t('test.submitted'), { tone: 'success' }) },
            )
          }
        >
          {t('test.done')}
        </Button>
        <OpenLetterButton id={letterId} kind="ghost" />
        <Button
          kind="transparent"
          onClick={() =>
            update.mutate({ id: app.id, patch: { next: { kind: 'wait' }, testTask: undefined } })
          }
        >
          {t('test.skip')}
        </Button>
      </div>
    </Card>
  );
}

export function RejectionBlock({ app }: { app: Application }) {
  const { t } = useT('events');
  const f = useFormat();
  const update = useUpdateApplication();
  const [reason, setReason] = useState(app.notes ?? '');
  const [letter, setLetter] = useState(false);
  const ev = app.history[app.history.length - 1];
  const afterInterview = app.history.some((h) => h.status === 'interview');
  return (
    <Card title={t('reject.title')} gap={14}>
      <div className="row-wrap">
        <StageBadge status="rejected" />
        <span data-text-style="body">
          {f.day(ev.at)}
          {app.archiveNote ? ` · ${app.archiveNote}` : ''}
        </span>
      </div>
      <p data-text-style="body-sm" className="muted">
        {afterInterview ? t('reject.afterInterview') : t('reject.template')}
      </p>
      {afterInterview && (
        <ComboField
          label={t('reject.reason')}
          placeholder={t('reject.reasonPh')}
          value={reason}
          onChange={setReason}
          options={t('reject.reasons', { returnObjects: true }) as string[]}
          onBlur={() => update.mutate({ id: app.id, patch: { notes: reason } })}
        />
      )}
      <div className="row-wrap">
        <Button kind="ghost" to="/vacancies">
          {t('reject.fresh')}
        </Button>
        {afterInterview && (
          <Button kind="ghost" icon="mail" onClick={() => setLetter(true)}>
            {t('reject.feedback')}
          </Button>
        )}
      </div>
      {afterInterview && (
        <LetterDialog
          app={app}
          open={letter}
          onClose={() => setLetter(false)}
          title={t('reject.feedback')}
          draft={t('reject.feedbackDraft', { title: app.title })}
        />
      )}
    </Card>
  );
}

export function ReviewBlock({ app }: { app: Application }) {
  const { t } = useT('tracker');
  const resolve = useResolveReview();
  const last = app.history[app.history.length - 1];
  const quote = last?.quote;
  return (
    <Card title={t('card.review.title')} tint="amber" gap={14}>
      {quote && (
        <blockquote data-text-style="body" className="cb-quote">
          {quote}
        </blockquote>
      )}
      <p data-text-style="body-sm" className="muted">
        {t('card.review.text')}
      </p>
      <div className="row-wrap">
        <Button
          loading={resolve.isPending && resolve.variables?.yes}
          onClick={() => resolve.mutate({ id: app.id, yes: true })}
        >
          {t('card.review.yes')}
        </Button>
        <Button
          kind="ghost"
          loading={resolve.isPending && !resolve.variables?.yes}
          onClick={() => resolve.mutate({ id: app.id, yes: false })}
        >
          {t('card.review.no')}
        </Button>
        <OpenLetterButton id={last?.letterId} />
      </div>
    </Card>
  );
}

export function OfferBlock({ app }: { app: Application }) {
  const { t } = useT('events');
  const f = useFormat();
  const update = useUpdateApplication();
  const change = useChangeStatus();
  const apps = useApplications();
  const navigate = useNavigate();
  const others = (apps.data ?? []).filter(
    (a) =>
      !a.archived && a.id !== app.id && ['invited', 'interview', 'test_task'].includes(a.status),
  );
  const [salary, setSalary] = useState(app.offer?.salary || NaN);
  const [deadline, setDeadline] = useState(app.offer?.deadline?.slice(0, 10) ?? '');
  const [start, setStart] = useState(app.offer?.start?.slice(0, 10) ?? '');
  const [letter, setLetter] = useState(false);
  const accepted = app.status === 'offer' && app.archived;
  const persist = useDebounced((offer: NonNullable<Application['offer']>) =>
    update.mutate({ id: app.id, patch: { offer } }),
  );
  const save = (patch: { salary?: number; start?: string; deadline?: string }) => {
    const iso = (d: string) => (d ? new Date(d).toISOString() : undefined);
    persist({
      ...app.offer,
      salary: salary || 0,
      start: iso(start),
      deadline: iso(deadline),
      ...patch,
    });
  };
  return (
    <Card title={t('offer.title', { company: app.company })} gap={16} tint="white">
      <div className="row-wrap">
        <StageBadge status="offer" />
        {deadline && (
          <span data-text-style="body">{t('offer.answerBy', { date: f.day(deadline) })}</span>
        )}
      </div>
      <div className="split-3">
        <NumberInput
          label={t('offer.salary')}
          value={salary}
          onChange={(v) => {
            setSalary(v);
            save({ salary: v || 0 });
          }}
          hint={t('offer.optional')}
        />
        <DateInput
          label={t('offer.start')}
          value={start}
          onChange={(v) => {
            setStart(v);
            save({ start: v ? new Date(v).toISOString() : undefined });
          }}
          hint={t('offer.optional')}
        />
        <DateInput
          label={t('offer.deadline')}
          value={deadline}
          onChange={(v) => {
            setDeadline(v);
            save({ deadline: v ? new Date(v).toISOString() : undefined });
          }}
          hint={t('offer.remind')}
        />
      </div>
      {others.length > 0 && (
        <StatusLine tone="info">
          {t('offer.others', { n: others.length, list: f.list(others.map((o) => o.company)) })}
        </StatusLine>
      )}
      <div className="row-wrap">
        <Button
          disabled={accepted}
          onClick={() => {
            if (app.status !== 'offer')
              change.mutate({ id: app.id, status: 'offer', source: 'manual' });
            update.mutate(
              { id: app.id, patch: { archived: true, archiveNote: t('offer.accepted') } },
              {
                onSuccess: () => {
                  toast(t('offer.accepted'), { tone: 'success' });
                  void navigate({ to: '/finish', search: { company: app.company } as never });
                },
              },
            );
          }}
        >
          {t('offer.accept')}
        </Button>
        <Button kind="ghost" to={`/offer/${app.id}`}>
          {t('offer.review')}
        </Button>
        <Button kind="ghost" icon="mail" onClick={() => setLetter(true)}>
          {t('offer.askTime')}
        </Button>
        <Button
          kind="transparent"
          onClick={() =>
            update.mutate(
              { id: app.id, patch: { archived: true, archiveNote: t('offer.declined') } },
              { onSuccess: () => toast(t('offer.declined')) },
            )
          }
        >
          {t('offer.decline')}
        </Button>
      </div>
      <LetterDialog
        app={app}
        open={letter}
        onClose={() => setLetter(false)}
        title={t('offer.askTimeTitle')}
        draft={t('offer.askTimeDraft', {
          title: app.title,
          date: f.day(addDays(5, deadline ? new Date(deadline) : new Date())),
        })}
      />
    </Card>
  );
}
