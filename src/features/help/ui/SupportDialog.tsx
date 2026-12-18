import { useEffect, useState } from 'react';
import {
  Button,
  Field,
  Modal,
  SelectField,
  StatusLine,
  SwitchRow,
  TextAreaField,
  toast,
} from '@/shared/ui';
import { useT } from '@/shared/i18n';
import { useDemo } from '@/shared/lib/demo';
import { useOnline } from '@/shared/lib/media';
import { readStored, writeStored } from '@/shared/lib/storage';

type Topic = 'pay' | 'mail' | 'cv' | 'other';

export function SupportDialog({
  open,
  onClose,
  question = '',
}: {
  open: boolean;
  onClose: () => void;
  question?: string;
}) {
  const { t } = useT('help');
  const online = useOnline();
  const screen = useDemo((s) => s.screen);
  const offline = !online || screen === 'offline';
  const [topic, setTopic] = useState<Topic>('pay');
  const [text, setText] = useState(() => readStored('supportDraft', ''));
  const [email, setEmail] = useState('v.dodonov@gmail.com');
  const [report, setReport] = useState(true);
  const [tried, setTried] = useState(false);
  const ask = open ? question : '';
  const [asked, setAsked] = useState('');
  if (ask !== asked) {
    setAsked(ask);
    if (ask) {
      setText(ask);
    }
  }
  useEffect(() => writeStored('supportDraft', text), [text]);
  const onSend = () => {
    setTried(true);
    if (!text.trim()) {
      return;
    }
    writeStored('supportDraft', '');
    toast(offline ? t('form.queued') : t('form.sent', { email }), { tone: 'success' });
    setText('');
    setTried(false);
    onClose();
  };
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('form.title')}
      width={560}
      footer={
        <>
          <Button kind="ghost" size="md" onClick={onClose}>
            {t('common:cancel')}
          </Button>
          <Button size="md" onClick={onSend}>
            {offline ? t('form.sendLater') : t('form.send')}
          </Button>
        </>
      }
    >
      {offline && (
        <StatusLine tone="warning" icon="wifi">
          {t('form.offline')}
        </StatusLine>
      )}
      <SelectField<Topic>
        label={t('form.topic')}
        value={topic}
        onChange={(v) => setTopic(v)}
        options={(['pay', 'mail', 'cv', 'other'] as const).map((v) => ({
          value: v,
          label: t(`form.topics.${v}`),
        }))}
      />
      <TextAreaField
        label={t('form.what')}
        value={text}
        onChange={(v) => setText(v)}
        rows={4}
        error={tried && !text.trim() ? t('form.required') : undefined}
      />
      <Field
        label={t('form.email')}
        type="email"
        autoComplete="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
      />
      <SwitchRow
        label={t('form.report')}
        description={t('form.reportText')}
        checked={report}
        onChange={(v) => setReport(v)}
      />
      {topic === 'pay' && (
        <p data-text-style="body-sm" className="muted">
          {t('form.payment')}
        </p>
      )}
    </Modal>
  );
}
