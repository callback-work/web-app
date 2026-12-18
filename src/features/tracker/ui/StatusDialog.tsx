import { useEffect, useEffectEvent, useState } from 'react';
import { Button, Modal, RadioRows, Segmented, StageBadge, StatusLine, toast } from '@/shared/ui';
import { useT } from '@/shared/i18n';
import { useFormat } from '@/shared/lib/intl';
import { canTransition } from '@/shared/model/types';
import type { AppStatus } from '@/shared/model/types';
import type { AnswerChannel, Application } from '../types';
import { lastEvent, useChangeStatus } from '../model/useTracker';

const ALL: AppStatus[] = ['viewed', 'test_task', 'invited', 'interview', 'offer', 'rejected'];

export function StatusDialog({ app, onClose }: { app: Application | null; onClose: () => void }) {
  const { t } = useT('tracker');
  const f = useFormat();
  const change = useChangeStatus();
  const options = app
    ? ALL.filter((s) => canTransition(app.status, s) || (app.needsReview && s === 'rejected'))
    : [];
  const [status, setStatus] = useState<AppStatus>(options[0] ?? 'viewed');
  const [channel, setChannel] = useState<AnswerChannel>('mail');
  const resetStatus = useEffectEvent(() => {
    if (app) {
      setStatus(options[0] ?? 'viewed');
    }
  });
  useEffect(() => {
    resetStatus();
  }, [app?.id]);

  if (!app) {
    return null;
  }
  const ev = lastEvent(app);
  const submit = () =>
    change.mutate(
      { id: app.id, status, source: 'manual', channel },
      {
        onSuccess: () => {
          toast(t('toast.status'), {
            tone: 'success',
            badge: <StageBadge status={status} />,
            detail: `${app.company} · ${app.title}`,
          });
          onClose();
        },
      },
    );

  return (
    <Modal
      open={!!app}
      onClose={onClose}
      title={t('status.title')}
      sub={`${app.company} · ${app.title}`}
      width={520}
      footer={
        options.length > 0 ? (
          <>
            <Button kind="ghost" size="md" onClick={onClose}>
              {t('common:cancel')}
            </Button>
            <Button size="md" onClick={submit} loading={change.isPending}>
              {t('common:save')}
            </Button>
          </>
        ) : undefined
      }
    >
      {options.length === 0 ? (
        <StatusLine tone="neutral">{t('status.none')}</StatusLine>
      ) : (
        <>
          {ev?.source === 'mail' && (
            <StatusLine tone="info" icon="mail">
              {t('status.fromMail', { date: f.day(ev.at) })}
            </StatusLine>
          )}
          <RadioRows
            label={t('status.label')}
            value={status}
            onChange={setStatus}
            items={options.map((s) => ({ value: s, title: t(`common:stage.${s}`) }))}
          />
          <div className="stack-8">
            <span data-text-style="label" id="ch-l">
              {t('status.channel')}
            </span>
            <Segmented<AnswerChannel>
              stretch
              label={t('status.channel')}
              value={channel}
              onChange={setChannel}
              items={(['mail', 'call', 'site', 'messenger'] as const).map((c) => ({
                value: c,
                label: t(`status.channels.${c}`),
              }))}
            />
          </div>
          {(status === 'offer' || status === 'rejected') && (
            <StatusLine tone="neutral">{t('status.final')}</StatusLine>
          )}
        </>
      )}
    </Modal>
  );
}
