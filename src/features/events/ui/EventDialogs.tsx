import { useState } from 'react';
import type { ReactNode } from 'react';
import {
  Avatar,
  Button,
  DateInput,
  Field,
  Modal,
  RadioRows,
  TextAreaField,
  TimeInput,
  toast,
} from '@/shared/ui';
import { useT } from '@/shared/i18n';
import { useFormat } from '@/shared/lib/intl';
import type { Application } from '@/shared/model/types';
import {
  firstSent,
  silenceDays,
  useChangeStatus,
  useUpdateApplication,
} from '@/features/tracker/model/useTracker';
import { useNavigate } from '@tanstack/react-router';
import { copyText, openMail } from '../model/calendar';
import { saveDebrief } from '../model/debrief';
import { DebriefFields } from './DebriefFields';
import type { DebriefDraft } from '../model/debrief';
import { useVacancies } from '@/features/vacancies/model/useVacancies';

export function LetterDialog({
  app,
  open,
  onClose,
  title,
  meta,
  draft,
  children,
  onSend,
}: {
  app: Application;
  open: boolean;
  onClose: () => void;
  title: string;
  meta?: string;
  draft: string;
  children?: ReactNode;
  onSend?: () => void;
}) {
  const { t } = useT('events');
  const [to, setTo] = useState(app.contact?.match(/[^\s<>,;·]+@[^\s<>,;·]+/)?.[0] ?? '');
  const [body, setBody] = useState(draft);
  const [shown, setShown] = useState(draft);
  if (draft !== shown) {
    setShown(draft);
    if (body === shown) {
      setBody(draft);
    }
  }
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      sub={t('silence.sub')}
      width={600}
      footer={
        <>
          <Button
            kind="ghost"
            size="md"
            icon="copy"
            onClick={async () => {
              if (await copyText(body)) {
                toast(t('silence.copied'), { icon: 'copy' });
              }
            }}
          >
            {t('common:copy')}
          </Button>
          <Button
            size="md"
            icon="mail"
            onClick={() => {
              openMail(to, app.title, body);
              onSend?.();
              onClose();
            }}
          >
            {t('silence.openMail')}
          </Button>
        </>
      }
    >
      <div className="row">
        <Avatar name={app.company} size="sm" />
        <span data-text-style="body-sm" className="muted">
          {meta ?? `${app.company} · ${app.title}`}
        </span>
      </div>
      <Field
        label={t('silence.to')}
        type="email"
        value={to}
        onChange={(e) => setTo(e.target.value)}
        autoComplete="email"
        placeholder={t('silence.toPh')}
        hint={to ? undefined : t('silence.toHint')}
      />
      <TextAreaField
        label={t('silence.body')}
        value={body}
        onChange={(v) => setBody(v)}
        rows={9}
        hint={t('silence.hint')}
      />
      {children}
    </Modal>
  );
}

export function SilenceDialog({
  app,
  open,
  onClose,
}: {
  app: Application;
  open: boolean;
  onClose: () => void;
}) {
  const { t } = useT('events');
  const f = useFormat();
  const update = useUpdateApplication();
  const days = t('common:days', { count: silenceDays(app) });
  return (
    <LetterDialog
      app={app}
      open={open}
      onClose={onClose}
      title={t('silence.title')}
      meta={t('silence.meta', { company: app.company, title: app.title, days })}
      onSend={() =>
        update.mutate({
          id: app.id,
          patch: { remindedAt: new Date().toISOString(), next: { kind: 'wait' } },
        })
      }
      draft={t('silence.draft', {
        date: f.day(firstSent(app) ?? app.history[0].at),
        title: app.title,
      })}
    >
      <div className="row-wrap">
        <Button kind="transparent" to={`/tracker/${app.id}`} onClick={onClose}>
          {t('silence.answered')}
        </Button>
        <Button
          kind="transparent"
          onClick={() =>
            update.mutate(
              { id: app.id, patch: { quiet: true, next: { kind: 'wait' } } },
              {
                onSuccess: () => {
                  toast(t('silence.muted', { company: app.company }));
                  onClose();
                },
              },
            )
          }
        >
          {t('silence.dontRemind')}
        </Button>
      </div>
    </LetterDialog>
  );
}

export function ChooseTimeDialog({
  app,
  open,
  onClose,
  initial,
}: {
  app: Application;
  open: boolean;
  onClose: () => void;
  initial?: string;
}) {
  const { t } = useT('events');
  const f = useFormat();
  const update = useUpdateApplication();
  const options = app.interview?.options ?? [];
  const [at, setAt] = useState(initial ?? options[0] ?? '');
  const name = (app.interview?.contact ?? app.contact ?? '').split(',')[0].trim();
  const onSave = () =>
    update.mutate(
      {
        id: app.id,
        patch: {
          status: 'interview',
          interview: { ...app.interview, at },
          next: { kind: 'prepare', due: at },
          history: [
            ...app.history,
            { status: 'interview', at: new Date().toISOString(), source: 'manual' },
          ],
        },
      },
      {
        onSuccess: () =>
          toast(t('tracker:card.choose.done', { date: f.dayTime(at) }), { icon: 'calendar' }),
      },
    );
  return (
    <LetterDialog
      app={app}
      open={open}
      onClose={onClose}
      title={t('choose.title')}
      onSend={onSave}
      draft={t(name ? 'choose.draft' : 'choose.draftNoName', {
        name,
        title: app.title,
        date: f.dayTime(at),
      })}
    >
      <RadioRows<string>
        label={t('choose.label')}
        value={at}
        onChange={(v) => setAt(v)}
        items={options.map((o) => ({ value: o, title: f.cap(f.dayTime(o)) }))}
      />
    </LetterDialog>
  );
}

export function TestSubmitDialog({
  app,
  open,
  onClose,
}: {
  app: Application;
  open: boolean;
  onClose: () => void;
}) {
  const { t } = useT('events');
  const update = useUpdateApplication();
  return (
    <LetterDialog
      app={app}
      open={open}
      onClose={onClose}
      title={t('testSend.title')}
      draft={t('testSend.draft', { title: app.title })}
      onSend={() =>
        update.mutate(
          { id: app.id, patch: { next: { kind: 'wait' } } },
          { onSuccess: () => toast(t('test.submitted'), { tone: 'success' }) },
        )
      }
    />
  );
}

export function InvitedDialog({
  app,
  open,
  onClose,
}: {
  app: Application;
  open: boolean;
  onClose: () => void;
}) {
  const { t } = useT('events');
  const f = useFormat();
  const update = useUpdateApplication();
  const change = useChangeStatus();
  const [date, setDate] = useState(app.interview?.at?.slice(0, 10) ?? '');
  const [time, setTime] = useState('15:00');
  const [link, setLink] = useState(app.interview?.link ?? '');
  const [note, setNote] = useState('');
  const [tried, setTried] = useState(false);
  const onSave = () => {
    setTried(true);
    if (!date) {
      return;
    }
    const at = new Date(`${date}T${time || '12:00'}`).toISOString();
    const go = () =>
      update.mutate(
        {
          id: app.id,
          patch: {
            interview: { ...app.interview, at, link },
            next: { kind: 'prepare', due: at },
            notes: note || app.notes,
          },
        },
        {
          onSuccess: () => {
            toast(t('invited.saved', { date: f.dayTime(at) }), { icon: 'calendar' });
            onClose();
          },
        },
      );
    if (app.status === 'interview') {
      go();
    } else {
      change.mutate({ id: app.id, status: 'interview', source: 'manual' }, { onSuccess: go });
    }
  };
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('invited.title')}
      sub={`${app.company} · ${app.title}`}
      width={520}
      footer={
        <>
          <Button kind="ghost" size="md" onClick={onClose}>
            {t('common:cancel')}
          </Button>
          <Button size="md" onClick={onSave} loading={update.isPending || change.isPending}>
            {t('common:save')}
          </Button>
        </>
      }
    >
      <div className="split split-even">
        <DateInput
          label={t('invited.date')}
          value={date}
          onChange={(v) => setDate(v)}
          min={new Date().toISOString().slice(0, 10)}
          hint={tried && !date ? t('invited.dateRequired') : undefined}
        />
        <TimeInput
          label={t('invited.time')}
          value={time}
          onChange={(v) => setTime(v)}
          hint={t('invited.timeHint')}
        />
      </div>
      <Field
        label={t('invited.link')}
        type="url"
        inputMode="url"
        value={link}
        onChange={(e) => setLink(e.target.value)}
        placeholder="https://"
      />
      <TextAreaField
        label={t('invited.note')}
        value={note}
        onChange={(v) => setNote(v)}
        rows={3}
        placeholder={t('invited.notePh')}
      />
    </Modal>
  );
}

export function HowItWentDialog({
  app,
  open,
  onClose,
}: {
  app: Application;
  open: boolean;
  onClose: () => void;
}) {
  const { t } = useT('events');
  const f = useFormat();
  const update = useUpdateApplication();
  const navigate = useNavigate();
  const v = (useVacancies().data ?? []).find((x) => x.id === app.vacancyId);
  const [d, setD] = useState<DebriefDraft>({ asked: [], stuck: [], next: '' });
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('after.title')}
      sub={[app.company, app.interview?.at && f.dayTime(app.interview.at)]
        .filter(Boolean)
        .join(' · ')}
      width={560}
      footer={
        <>
          <Button kind="ghost" size="md" onClick={onClose}>
            {t('common:later')}
          </Button>
          <Button
            size="md"
            disabled={!d.how}
            loading={update.isPending}
            onClick={() => {
              const { how } = d;
              if (!how) {
                return;
              }
              const line = `${app.interview?.at ? `${f.day(app.interview.at)} · ` : ''}${t(`after.${how}`)}${d.asked.length > 0 ? `: ${d.asked.join(', ')}` : ''}`;
              saveDebrief({
                appId: app.id,
                company: app.company,
                at: app.interview?.at,
                how,
                asked: d.asked.join('\n'),
              });
              update.mutate(
                {
                  id: app.id,
                  patch: {
                    notes: [app.notes, line].filter(Boolean).join('\n'),
                    next: { kind: 'wait' },
                  },
                },
                {
                  onSuccess: () => {
                    toast(t('after.saved'), {
                      action: {
                        label: t('after.full'),
                        onClick: () => {
                          void navigate({
                            to: `/prep/${app.id}`,
                            search: { tab: 'after' },
                          });
                        },
                      },
                    });
                    onClose();
                  },
                },
              );
            }}
          >
            {t('common:save')}
          </Button>
        </>
      }
    >
      <DebriefFields value={d} onChange={(v) => setD(v)} v={v} />
    </Modal>
  );
}
