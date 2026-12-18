import { useState } from 'react';
import type { ReactNode } from 'react';
import { companyPath } from '@/features/company/model/company';
import { useNavigate, useParams } from '@tanstack/react-router';
import {
  Button,
  Card,
  DotsMenu,
  Empty,
  Modal,
  PageHeader,
  RadioRows,
  SkeletonRows,
  StageBadge,
  SwitchRow,
  TextAreaField,
  toast,
} from '@/shared/ui';
import { useT } from '@/shared/i18n';
import { useFormat } from '@/shared/lib/intl';
import type { AppStatus, StatusEvent } from '@/shared/model/types';
import {
  ChooseTimeDialog,
  HowItWentDialog,
  InvitedDialog,
  SilenceDialog,
} from '@/features/events/ui/EventDialogs';
import { InterviewBanner } from '@/features/events/ui/InterviewBanner';
import {
  OfferBlock,
  RejectionBlock,
  ReviewBlock,
  TestTaskBlock,
} from '@/features/events/ui/EventBlocks';
import {
  confidenceLevel,
  firstSent,
  nextKind,
  silenceDays,
  useApplication,
  useArchive,
  useChangeStatus,
  useCorrectMail,
  useRemove,
  useUndoMail,
  useUpdateApplication,
} from '../model/useTracker';
import { reportMistake } from '../model/corrections';
import { StatusDialog } from './StatusDialog';
import { ContactCard } from './ContactCard';
import type { Application } from '../types';
import { OpenLetterButton } from '@/features/mail/ui/LetterView';

const statusBadge = (status: AppStatus) => <StageBadge status={status} />;

export function ApplicationPage() {
  const { id } = useParams({ strict: false }) as { id: string };
  const { t } = useT('tracker');
  const f = useFormat();
  const q = useApplication(id);
  const navigate = useNavigate();
  const archive = useArchive();
  const remove = useRemove();
  const [statusOpen, setStatusOpen] = useState(false);

  if (q.isPending) {
    return (
      <div className="stack-24">
        <PageHeader
          title={<span className="sr-only">{t('common:loading')}</span>}
          back="/tracker"
        />
        <Card>
          <SkeletonRows n={5} />
        </Card>
      </div>
    );
  }
  if (q.isError || !q.data) {
    return (
      <Card>
        <Empty
          icon="search"
          title={t('card.notFound.title')}
          text={t('card.notFound.text')}
          actions={
            <Button size="md" to="/tracker">
              {t('card.notFound.back')}
            </Button>
          }
        />
      </Card>
    );
  }
  const a = q.data;
  const sent = firstSent(a);
  return (
    <div className="stack-24">
      <PageHeader
        back="/tracker"
        title={a.company}
        sub={[a.title, a.city, t(`common:source.${a.source}`)].filter(Boolean).join(' · ')}
        actions={
          <>
            <Button size="md" kind="transparent" icon="bag" to={companyPath(a.company)}>
              {t('card.company')}
            </Button>
            {a.vacancyId && (
              <Button
                size="md"
                kind="transparent"
                icon="vacancies"
                to={`/vacancies/${a.vacancyId}`}
              >
                {t('card.openVacancy')}
              </Button>
            )}
            <Button size="md" kind="ghost" onClick={() => setStatusOpen(true)}>
              {t('menu.status')}
            </Button>
            <DotsMenu
              size="md"
              kind="ghost"
              label={t('rowMenu', { company: a.company })}
              items={[
                {
                  label: a.archived ? t('menu.restore') : t('menu.archive'),
                  onSelect: () => archive.mutate({ id: a.id, archived: !a.archived }),
                },
                {
                  label: t('menu.remove'),
                  danger: true,
                  onSelect: () =>
                    remove.mutate(a.id, {
                      onSuccess: () => {
                        void navigate({ to: '/tracker' });
                      },
                    }),
                },
              ]}
            />
          </>
        }
      />
      <NextMove a={a} />
      <div className="cb-app-grid">
        <QuickStatus a={a} onOther={() => setStatusOpen(true)} />
        <ContactCard key={a.id} a={a} />
        <NotesCard a={a} />
      </div>
      <PathCard
        a={a}
        since={
          sent ? t('since', { date: f.day(sent) }) : t('savedOn', { date: f.day(a.history[0].at) })
        }
      />
      <StatusDialog app={statusOpen ? a : null} onClose={() => setStatusOpen(false)} />
    </div>
  );
}

function NextMove({ a }: { a: Application }) {
  const { t } = useT('tracker');
  const f = useFormat();
  const [dialog, setDialog] = useState<'silence' | 'invited' | 'after' | 'choose' | null>(null);
  const [option, setOption] = useState<string>();
  const onCloseDialog = () => setDialog(null);
  let block: ReactNode = null;

  if (a.needsReview) {
    block = <ReviewBlock app={a} />;
  } else if (a.status === 'rejected') {
    block = <RejectionBlock app={a} />;
  } else if (a.status === 'offer' || a.next?.kind === 'offer') {
    block = <OfferBlock app={a} />;
  } else if (a.next?.kind === 'test') {
    block = <TestTaskBlock app={a} />;
  } else if (a.next?.kind === 'choose_time' && a.interview?.options) {
    block = (
      <Card title={t('card.choose.title')} tint="amber" gap={14}>
        <p data-text-style="body">
          {t('card.choose.text', { contact: a.interview.contact ?? a.contact ?? '' })}
        </p>
        <div className="row-wrap">
          {a.interview.options.map((o, i) => (
            <Button
              key={o}
              kind={i === 0 ? 'primary' : 'ghost'}
              onClick={() => {
                setOption(o);
                setDialog('choose');
              }}
            >
              {f.cap(f.dayTime(o))}
            </Button>
          ))}
          <Button kind="transparent" onClick={() => setDialog('invited')}>
            {t('events:invited.title')}
          </Button>
        </div>
      </Card>
    );
  } else if (a.status === 'interview' && a.interview?.at) {
    const past = new Date(a.interview.at).getTime() < Date.now();
    block = past ? (
      <Card title={t('events:after.title')} tint="amber" gap={12}>
        <div className="row">
          <Button onClick={() => setDialog('after')}>{t('events:after.ask')}</Button>
        </div>
      </Card>
    ) : (
      <InterviewBanner app={a} />
    );
  } else if (a.status === 'invited') {
    block = (
      <Card title={t('events:invited.title')} gap={12}>
        <div className="row">
          <Button onClick={() => setDialog('invited')}>{t('events:invited.date')}</Button>
        </div>
      </Card>
    );
  } else if (a.status === 'saved') {
    block = (
      <Card title={t('card.saved.title')} gap={12}>
        <p data-text-style="body" className="muted">
          {t('card.saved.text')}
        </p>
        {a.vacancyId && (
          <div className="row">
            <Button to={`/adapt/${a.vacancyId}`}>{t('card.saved.action')}</Button>
          </div>
        )}
      </Card>
    );
  } else if (!a.archived) {
    const days = silenceDays(a);
    block = (
      <Card title={t('card.waiting.title')} gap={12}>
        <p data-text-style="body" className="muted">
          {days === 0
            ? t('card.waiting.today')
            : t('card.waiting.text', { days: t('common:days', { count: days }) })}
        </p>
        <div className="row-wrap">
          <Button
            kind={nextKind(a) === 'remind' ? 'primary' : 'ghost'}
            icon="mail"
            onClick={() => setDialog('silence')}
          >
            {t('card.waiting.remind')}
          </Button>
          <Button kind="transparent" onClick={() => setDialog('invited')}>
            {t('events:invited.title')}
          </Button>
        </div>
      </Card>
    );
  }
  return (
    <>
      {block}
      {dialog === 'silence' && <SilenceDialog app={a} open onClose={onCloseDialog} />}
      {dialog === 'invited' && <InvitedDialog app={a} open onClose={onCloseDialog} />}
      {dialog === 'after' && <HowItWentDialog app={a} open onClose={onCloseDialog} />}
      {dialog === 'choose' && (
        <ChooseTimeDialog app={a} open onClose={onCloseDialog} initial={option} />
      )}
    </>
  );
}

const EXPECT: Partial<Record<AppStatus, true>> = {
  sent: true,
  viewed: true,
  test_task: true,
  invited: true,
  interview: true,
};

function PathCard({ a, since }: { a: Application; since: string }) {
  const { t } = useT('tracker');
  const f = useFormat();
  const events = a.history.toReversed();
  const undo = useUndoMail();
  const update = useUpdateApplication();
  const [wrong, setWrong] = useState(false);
  const latest = events.at(0);
  const latestFromMail = latest?.source === 'mail' && a.history.length > 1 && !a.needsReview;
  const onTakeBack = () => {
    const before = {
      status: a.status,
      history: a.history,
      next: a.next,
      archived: a.archived,
      needsReview: a.needsReview,
      interview: a.interview,
      testTask: a.testTask,
      offer: a.offer,
    };
    undo.mutate(a.id, {
      onSuccess: (x) =>
        toast(t('mail.undone'), {
          badge: statusBadge(x.status),
          detail: `${a.company} · ${a.title}`,
          action: {
            label: t('mail.redo'),
            onClick: () => update.mutate({ id: a.id, patch: before }),
          },
        }),
    });
  };
  return (
    <Card
      title={t('card.path')}
      gap={12}
      aside={
        <span data-text-style="body-sm" className="muted">
          {since}
        </span>
      }
    >
      <ol className="cb-timeline">
        {EXPECT[a.status] && !a.archived && (
          <li data-state="future">
            <span className="cb-tl-dot" aria-hidden="true" />
            <div>
              <div data-text-style="label" className="muted">
                {t('card.expected')}
              </div>
              <div data-text-style="body" className="muted">
                {t(`card.expectedText.${a.status}`)}
              </div>
            </div>
          </li>
        )}
        {events.map((e, i) => (
          <li key={`${e.status}-${e.at}`} data-state={i === 0 ? 'now' : 'past'}>
            <span className="cb-tl-dot" aria-hidden="true" />
            <div className="stack-8" style={{ gap: 4 }}>
              <div className="row-wrap">
                <StageBadge status={e.status} review={i === 0 && a.needsReview} />
                <span data-text-style="body-sm" className="muted">
                  {f.cap(f.dayTime(e.at))}
                </span>
                {i === 0 && (
                  <span data-text-style="body-sm" className="muted">
                    · {t('card.now')}
                  </span>
                )}
              </div>
              <div data-text-style="body-sm" className="muted">
                {t(`card.source.${e.source}`)}
                {e.source === 'mail' &&
                  !(i === 0 && a.needsReview) &&
                  ` · ${t(`mail.confidence.${confidenceLevel(e)}`)}`}
              </div>
              {e.quote && (
                <blockquote data-text-style="body-sm" className="cb-quote">
                  {e.quote}
                </blockquote>
              )}
              {e.letterId && !(i === 0 && a.needsReview) && (
                <div className="row">
                  <OpenLetterButton id={e.letterId} />
                </div>
              )}
              {i === 0 && latestFromMail && (
                <div className="row-wrap">
                  <Button kind="transparent" loading={undo.isPending} onClick={onTakeBack}>
                    {t('mail.undo')}
                  </Button>
                  <Button kind="transparent" onClick={() => setWrong(true)}>
                    {t('mail.wrong')}
                  </Button>
                </div>
              )}
            </div>
          </li>
        ))}
      </ol>
      {wrong && latest && <WrongDialog a={a} last={latest} onClose={() => setWrong(false)} />}
    </Card>
  );
}

const MAIL_STATUSES: AppStatus[] = [
  'viewed',
  'test_task',
  'invited',
  'interview',
  'offer',
  'rejected',
];

function WrongDialog({
  a,
  last,
  onClose,
}: {
  a: Application;
  last: StatusEvent;
  onClose: () => void;
}) {
  const { t } = useT('tracker');
  const correct = useCorrectMail();
  const undo = useUndoMail();
  const [now, setNow] = useState<AppStatus | 'none'>(
    MAIL_STATUSES.find((s) => s !== last.status) ?? 'none',
  );
  const [share, setShare] = useState(false);
  const done = () => {
    reportMistake({ company: a.company, was: last.status, now, quote: last.quote, shared: share });
    toast(t('mail.thanks'), { detail: share ? t('mail.sentQuote') : t('mail.sentStatuses') });
    onClose();
  };
  const onSave = () =>
    now === 'none'
      ? undo.mutate(a.id, { onSuccess: done })
      : correct.mutate({ id: a.id, status: now }, { onSuccess: done });
  return (
    <Modal
      open
      onClose={onClose}
      title={t('mail.wrongTitle')}
      sub={t('mail.wrongSub', { status: t(`common:stage.${last.status}`).toLowerCase() })}
      width={520}
      footer={
        <>
          <Button kind="ghost" size="md" onClick={onClose}>
            {t('common:cancel')}
          </Button>
          <Button size="md" loading={correct.isPending || undo.isPending} onClick={onSave}>
            {t('common:save')}
          </Button>
        </>
      }
    >
      <RadioRows<AppStatus | 'none'>
        label={t('mail.wrongLabel')}
        value={now}
        onChange={(next) => setNow(next)}
        items={[
          ...MAIL_STATUSES.filter((s) => s !== last.status).map((s) => ({
            value: s,
            title: t(`common:stage.${s}`),
          })),
          { value: 'none' as const, title: t('mail.none'), text: t('mail.noneText') },
        ]}
      />
      {last.quote && (
        <SwitchRow
          label={t('mail.share')}
          description={t('mail.shareText')}
          checked={share}
          onChange={(next) => setShare(next)}
        />
      )}
    </Modal>
  );
}

const QUICK: Partial<Record<AppStatus, AppStatus[]>> = {
  saved: ['sent'],
  sent: ['viewed', 'invited', 'rejected'],
  viewed: ['invited', 'test_task', 'rejected'],
  test_task: ['invited', 'rejected'],
  invited: ['interview', 'rejected'],
  interview: ['offer', 'rejected'],
};

function QuickStatus({ a, onOther }: { a: Application; onOther: () => void }) {
  const { t } = useT('tracker');
  const change = useChangeStatus();
  const update = useUpdateApplication();
  const options = a.archived ? [] : (QUICK[a.status] ?? []);
  if (options.length === 0) {
    return null;
  }
  const set = (status: AppStatus) => {
    const before = {
      status: a.status,
      history: a.history,
      next: a.next,
      archived: a.archived,
      needsReview: a.needsReview,
    };
    change.mutate(
      { id: a.id, status, source: 'manual' },
      {
        onSuccess: () =>
          toast(t('quick.done'), {
            tone: 'success',
            badge: statusBadge(status),
            detail: `${a.company} · ${a.title}`,
            action: {
              label: t('common:undo'),
              onClick: () => update.mutate({ id: a.id, patch: before }),
            },
          }),
      },
    );
  };
  return (
    <Card title={t('quick.title')} gap={14}>
      <div className="cb-quick-now">
        <span data-text-style="body-sm" className="muted">
          {t('quick.now')}
        </span>
        <StageBadge status={a.status} size="sm" />
      </div>
      <div className="row-wrap">
        {options.map((s) => (
          <Button
            key={s}
            kind="ghost"
            loading={change.isPending && change.variables?.status === s}
            onClick={() => set(s)}
          >
            {t(`common:stage.${s}`)}
          </Button>
        ))}
        <Button kind="transparent" onClick={onOther}>
          {t('quick.other')}
        </Button>
      </div>
    </Card>
  );
}

function NotesCard({ a }: { a: Application }) {
  const { t } = useT('tracker');
  const [open, setOpen] = useState(false);
  const [remind, setRemind] = useState(true);
  const notes = a.notes?.trim();
  return (
    <Card
      title={t('card.notes')}
      gap={12}
      aside={
        notes && (
          <Button kind="transparent" icon="edit" onClick={() => setOpen(true)}>
            {t('contact.edit')}
          </Button>
        )
      }
    >
      {notes ? (
        <button
          type="button"
          className="cb-note"
          data-text-style="body"
          onClick={() => setOpen(true)}
        >
          {notes}
        </button>
      ) : (
        <>
          <p data-text-style="body" className="muted">
            {t('card.notesEmpty')}
          </p>
          <div className="row">
            <Button kind="ghost" icon="plus" onClick={() => setOpen(true)}>
              {t('card.notesAdd')}
            </Button>
          </div>
        </>
      )}
      {a.status === 'interview' && (
        <SwitchRow label={t('card.remind')} checked={remind} onChange={(next) => setRemind(next)} />
      )}
      {open && <NotesDialog a={a} onClose={() => setOpen(false)} />}
    </Card>
  );
}

function NotesDialog({ a, onClose }: { a: Application; onClose: () => void }) {
  const { t } = useT('tracker');
  const update = useUpdateApplication();
  const [notes, setNotes] = useState(a.notes ?? '');
  const onSave = () =>
    update.mutate(
      { id: a.id, patch: { notes: notes.trim() || undefined } },
      { onSuccess: onClose },
    );
  return (
    <Modal
      open
      onClose={onClose}
      title={t('card.notes')}
      sub={`${a.company} · ${a.title}`}
      width={560}
      footer={
        <>
          <Button kind="ghost" size="md" onClick={onClose}>
            {t('common:cancel')}
          </Button>
          <Button size="md" loading={update.isPending} onClick={onSave}>
            {t('common:save')}
          </Button>
        </>
      }
    >
      <TextAreaField
        label={<span className="sr-only">{t('card.notes')}</span>}
        placeholder={t('card.notesPh')}
        value={notes}
        onChange={(next) => setNotes(next)}
        rows={8}
      />
    </Modal>
  );
}
