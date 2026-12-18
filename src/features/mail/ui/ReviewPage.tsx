import { useState } from 'react';
import { Avatar, BareFrame, Button, Card, Empty, SelectField, StageBadge, toast } from '@/shared/ui';
import { useT } from '@/shared/i18n';
import type { AppStatus } from '@/shared/model/types';
import { useStatusFromMail } from '@/features/tracker/model/useTracker';
import { reportMistake, ruleFor } from '@/features/tracker/model/corrections';
import { useFormat } from '@/shared/lib/intl';
import { mailSearchUrl, useMail } from '../model/store';

interface Letter { company: string; from: string; text: string; status: AppStatus }

/** M-06: a short queue of emails Callback isn't sure about. */
export function ReviewPage() {
  const { t } = useT('mail');
  const letters = t('review.letters', { returnObjects: true }) as Letter[];
  const f = useFormat();
  const [i, setI] = useState(0);
  const [setting, setSetting] = useState(false);
  const [status, setStatus] = useState<AppStatus>('viewed');
  const save = useStatusFromMail();
  const address = useMail((s) => s.address);
  const next = () => { setSetting(false); setI((x) => x + 1); };
  if (i >= letters.length) {
    return <BareFrame><h1 className="sr-only" data-page-title>{t('review.title')}</h1><Card><Empty icon="check" title={t('review.done.title')} text={t('review.done.text')} actions={<Button size="md" to="/today">{t('review.done.go')}</Button>} /></Card></BareFrame>;
  }
  const raw = letters[i];
  // F-38: a letter like one the user corrected before is read by their rule, not by the parser.
  const rule = ruleFor(raw.text);
  const l = rule ? { ...raw, status: rule.now } : raw;
  const letter = mailSearchUrl(address, `from:${l.from}`);
  const apply = (s: AppStatus) => {
    if (s !== l.status) reportMistake({ company: l.company, was: l.status, now: s, quote: l.text, shared: false });
    save.mutate({ company: l.company, from: l.from, status: s, quote: l.text, title: t('review.noRole') }, { onSuccess: () => { toast(t('tracker:toast.status'), { tone: 'success', badge: <StageBadge status={s} />, detail: l.company }); next(); } });
  };
  return (
    <BareFrame>
      <div className="row" style={{ alignItems: 'baseline' }}><h1 data-text-style="heading-lg" style={{ flex: 1 }} data-page-title tabIndex={-1}>{t('review.title')}</h1><span data-text-style="body-sm" className="muted" aria-live="polite">{t('review.counter', { n: i + 1, total: letters.length })}</span></div>
      <p data-text-style="body" className="muted">{t('review.text')}</p>
      <Card gap={16} key={i}>
        <div className="row" style={{ gap: 12 }}><Avatar name={l.company} /><div style={{ flex: 1 }}><div data-text-style="label-lg">{l.company}</div><div data-text-style="body-sm" className="muted">{l.from}</div></div></div>
        <blockquote data-text-style="body" className="cb-quote" style={{ color: 'var(--label)' }}>{l.text}</blockquote>
        <div className="row"><span data-text-style="body">{t('review.understood')}</span><StageBadge status={l.status} size="sm" /></div>
        {rule && <p data-text-style="body-sm" className="muted">{t('review.byRule', { date: f.day(rule.at) })}</p>}
        {setting && <SelectField<AppStatus> label={t('review.status')} value={status} onChange={setStatus} options={(['viewed', 'test_task', 'invited', 'interview', 'offer', 'rejected'] as const).map((s) => ({ value: s, label: t(`common:stage.${s}`) }))} />}
        <div className="row-wrap">
          {setting
            ? <Button size="md" loading={save.isPending} onClick={() => apply(status)}>{t('review.apply')}</Button>
            : <><Button size="md" icon="check" loading={save.isPending} onClick={() => apply(l.status)}>{t('review.right')}</Button>
              <Button size="md" kind="ghost" onClick={() => setSetting(true)}>{t('review.set')}</Button>
              {letter && <Button size="md" kind="transparent" href={letter}>{t('review.open')}</Button>}</>}
        </div>
      </Card>
      <div className="row"><Button size="md" kind="transparent" to="/today">{t('review.skipAll')}</Button></div>
    </BareFrame>
  );
}
