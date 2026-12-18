import { Button, Icon, toast } from '@/shared/ui';
import { useT } from '@/shared/i18n';
import { useFormat } from '@/shared/lib/intl';
import type { Application } from '@/shared/model/types';
import { copyText, downloadIcs } from '../model/calendar';

const SERVICES: Array<[RegExp, string]> = [
  [/telemost\.yandex/, 'Яндекс Телемост'],
  [/meet\.google/, 'Google Meet'],
  [/zoom\.us/, 'Zoom'],
  [/teams\.microsoft|teams\.live/, 'Microsoft Teams'],
  [/ktalk\.ru/, 'Толк'],
  [/sber-?jazz|salutejazz/, 'Jazz'],
];
const service = (url: string) => {
  let h = url;
  try {
    h = new URL(url).hostname.replace(/^www\./, '');
  } catch {}
  return SERVICES.find(([re]) => re.test(h))?.[1] ?? h;
};

export function InterviewBanner({ app, onReply }: { app: Application; onReply?: () => void }) {
  const { t } = useT('events');
  const f = useFormat();
  const iv = app.interview;
  const options = app.next?.kind === 'choose_time' ? iv?.options : undefined;
  const choosing = Boolean(options?.length);
  const contact = iv?.contact ?? app.contact;
  const where = iv?.link
    ? t('banner.where', { service: service(iv.link) })
    : contact
      ? t('banner.linkInMail', { contact })
      : t('banner.noLink');
  const today = iv?.at ? new Date(iv.at).toDateString() === new Date().toDateString() : false;
  const onAddToCalendar = () => {
    if (!iv?.at) {
      return;
    }
    const { at } = iv;
    const ok = downloadIcs({
      title: t('banner.title', { company: app.company }),
      start: at,
      url: iv.link,
      description: app.title,
    });
    if (ok) {
      toast(t('banner.icsSaved'), { icon: 'calendar' });
    } else {
      toast(t('banner.icsFailed'), {
        tone: 'error',
        action: {
          label: t('banner.copyDate'),
          onClick: () => {
            void copyText(`${f.dayTime(at)} ${iv.link ?? ''}`);
          },
        },
      });
    }
  };
  return (
    <section
      className="cb-banner"
      data-tone={choosing ? undefined : 'info'}
      aria-labelledby={`bn-${app.id}`}
    >
      <span aria-hidden="true" className="cb-banner-icon">
        <Icon name="calendar" size="lg" />
      </span>
      <div className="cb-banner-text">
        <h2 data-text-style="title-lg" id={`bn-${app.id}`}>
          {choosing
            ? t('banner.choose', { company: app.company })
            : t('banner.title', { company: app.company })}
        </h2>
        <div data-text-style="body">
          {choosing
            ? t('banner.chooseWhen', { options: f.list((options ?? []).map((o) => f.dayTime(o))) })
            : iv?.at
              ? f.cap(f.dayTime(iv.at))
              : ''}
        </div>
        <div data-text-style="body-sm" className="muted">
          {choosing ? t('banner.chooseWho', { contact: iv?.contact ?? '' }) : where}
        </div>
      </div>
      <div className="cb-banner-actions">
        {choosing ? (
          <Button size="md" to={`/tracker/${app.id}`} onClick={onReply}>
            {t('banner.reply')}
          </Button>
        ) : (
          <>
            {today && iv?.link ? (
              <Button size="md" icon="link" href={iv.link}>
                {t('banner.join')}
              </Button>
            ) : (
              <Button size="md" icon="calendar" onClick={onAddToCalendar}>
                {t('banner.addCalendar')}
              </Button>
            )}
            <Button size="md" kind="ghost" to={`/prep/${app.id}`}>
              {t('banner.prepare')}
            </Button>
          </>
        )}
      </div>
    </section>
  );
}
