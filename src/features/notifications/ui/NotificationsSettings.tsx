import { useState } from 'react';
import {
  Button,
  Card,
  FORM_GAP,
  Modal,
  SelectField,
  StatusLine,
  SwitchRow,
  TimeInput,
  toast,
} from '@/shared/ui';
import { useT } from '@/shared/i18n';
import { useExtension } from '@/features/extension/model/presence';
import { notify, permission, requestPermission } from '../model/notify';
import type { NotifyPermission } from '../model/notify';
import { inQuietHours, setNotifyPrefs, useNotifyPrefs } from '../model/prefs';

const SILENCE_DAYS = [5, 7, 10, 14];

export function NotificationsSettings() {
  const { t } = useT('notifications');
  const p = useNotifyPrefs((s) => s);
  const ext = useExtension().has('notify');
  const [perm, setPerm] = useState<NotifyPermission>(permission());
  const [ask, setAsk] = useState(false);
  const set = setNotifyPrefs;
  const onEnable = async () => {
    const r = await requestPermission();
    setPerm(r);
    setAsk(false);
    toast(r === 'granted' ? t('ask.granted') : t('ask.denied'), {
      icon: 'bell',
      tone: r === 'granted' ? 'success' : 'neutral',
    });
  };
  return (
    <>
      {perm === 'denied' && (
        <StatusLine tone="warning" icon="bell" action={{ label: t('how'), to: '/help' }}>
          {t('denied')}
        </StatusLine>
      )}
      {perm === 'unsupported' && (
        <StatusLine tone="info" icon="bell">
          {t('unsupported')}
        </StatusLine>
      )}
      {perm === 'default' && (
        <StatusLine
          tone="info"
          icon="bell"
          action={{ label: t('enable'), onClick: () => setAsk(true) }}
        >
          {t('off')}
        </StatusLine>
      )}
      {!ext && (
        <StatusLine tone="info" icon="puzzle">
          {t('noExt')}
        </StatusLine>
      )}
      <Card
        title={t('title')}
        gap={FORM_GAP}
        aside={
          perm === 'granted' ? (
            <Button
              kind="ghost"
              onClick={() =>
                toast(notify(t('testTitle'), t('testBody')) ? t('testSent') : t('testFailed'))
              }
            >
              {t('test')}
            </Button>
          ) : undefined
        }
      >
        <SwitchRow
          label={t('types.invite')}
          description={t('types.inviteText')}
          checked={p.invite}
          onChange={(v) => set({ invite: v })}
        />
        <SwitchRow
          label={t('types.deadlines')}
          description={t('types.deadlinesText')}
          checked={p.deadlines}
          onChange={(v) => set({ deadlines: v })}
        />
        <SwitchRow
          label={t('types.fresh')}
          description={t('types.freshText')}
          checked={p.fresh}
          onChange={(v) => set({ fresh: v })}
        />
        <SwitchRow
          label={t('types.silence')}
          description={t('types.silenceText', { days: t('common:days', { count: p.silenceDays }) })}
          checked={p.silence}
          onChange={(v) => set({ silence: v })}
        />
        <SwitchRow
          label={t('types.rejects')}
          description={t('types.rejectsText')}
          checked={p.rejects}
          onChange={(v) => set({ rejects: v })}
        />
        <SwitchRow
          label={t('types.week')}
          description={t('types.weekText')}
          checked={p.week}
          onChange={(v) => set({ week: v })}
        />
      </Card>
      <Card title={t('silence.title')} gap={12}>
        <p data-text-style="body-sm" className="muted">
          {t('silence.text')}
        </p>
        <div style={{ maxWidth: 280 }}>
          <SelectField<string>
            label={t('silence.label')}
            value={String(p.silenceDays)}
            onChange={(v) => set({ silenceDays: Number(v) })}
            options={SILENCE_DAYS.map((d) => ({
              value: String(d),
              label: t('common:days', { count: d }),
            }))}
          />
        </div>
      </Card>
      <Card title={t('quiet')} gap={12}>
        <p data-text-style="body-sm" className="muted">
          {inQuietHours(p) ? t('quietNow', { to: p.to }) : t('quietText')}
        </p>
        <div className="split split-even">
          <TimeInput label={t('from')} value={p.from} onChange={(v) => v && set({ from: v })} />
          <TimeInput label={t('to')} value={p.to} onChange={(v) => v && set({ to: v })} />
        </div>
      </Card>
      <Modal
        open={ask}
        onClose={() => setAsk(false)}
        title={t('ask.title')}
        width={480}
        footer={
          <>
            <Button kind="ghost" size="md" onClick={() => setAsk(false)}>
              {t('ask.later')}
            </Button>
            <Button size="md" onClick={onEnable}>
              {t('ask.submit')}
            </Button>
          </>
        }
      >
        <p data-text-style="body">{t('ask.text')}</p>
        <p data-text-style="body-sm" className="muted">
          {t('ask.note')}
        </p>
      </Modal>
    </>
  );
}
