import { Button, InfoRow, StatusLine } from '@/shared/ui';
import { useT } from '@/shared/i18n';
import { useFormat } from '@/shared/lib/intl';
import { useCollect } from '../model/collect';
import { useMail } from '../model/store';

export function HistoryRow() {
  const { t } = useT('mail');
  const f = useFormat();
  const mail = useMail((s) => s);
  const run = useCollect((s) => (s.status === 'run' ? s.read : null));
  let text = t('history.none');
  let action = t('history.collect');
  if (run !== null) { text = t('history.run', { n: run }); action = t('history.open'); }
  else if (mail.history === 'partial') { text = t('history.partial'); action = t('history.resume'); }
  else if (mail.history === 'done') { text = t('history.done', { date: f.day(mail.historyAt ?? mail.lastCheck) }); action = t('history.open'); }
  return (
    <InfoRow icon="calendar" title={t('history.title')} text={text}
      right={<Button kind={mail.history === 'done' || run !== null ? 'transparent' : 'ghost'} to="/mail/collect">{action}</Button>} />
  );
}

export function HistoryNotice() {
  const { t } = useT('mail');
  const mail = useMail((s) => s);
  const running = useCollect((s) => s.status === 'run');
  if (mail.status !== 'connected' || mail.history === 'done' || running) return null;
  const partial = mail.history === 'partial';
  return (
    <StatusLine tone="info" icon="mail" action={{ label: t(partial ? 'history.resume' : 'history.collect'), to: '/mail/collect' }}>
      {t(partial ? 'history.todayPartial' : 'history.today')}
    </StatusLine>
  );
}
