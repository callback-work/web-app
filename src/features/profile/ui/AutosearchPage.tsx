import { Button, Card, PageHeader, StatusLine, toast } from '@/shared/ui';
import { useT } from '@/shared/i18n';
import { useFormat } from '@/shared/lib/intl';
import { useDemo } from '@/shared/lib/demo';
import { saveProfile, useProfile } from '../model/store';

export function AutosearchCard() {
  const { t } = useT('profile');
  const f = useFormat();
  const p = useProfile((s) => s);
  const screen = useDemo((s) => s.screen);
  const query = [
    p.roles[0]?.toLowerCase(),
    p.cities,
    t(`formats.${p.format}`).toLowerCase(),
    p.salary ? t('common:salary.from', { from: f.rub(p.salary) }) : '',
  ]
    .filter(Boolean)
    .join(', ');
  const steps = t('autosearch.steps', { returnObjects: true, query }) as Array<{
    t: string;
    s: string;
  }>;
  const url = `https://hh.ru/search/vacancy?text=${encodeURIComponent(p.roles[0] ?? '')}${p.salary ? `&salary=${p.salary}` : ''}`;
  return (
    <>
      {p.autosearch === 'waiting' &&
        (screen === 'error' ? (
          <StatusLine
            tone="warning"
            action={{
              label: t('autosearch.hhSettings'),
              onClick: () =>
                window.open('https://hh.ru/applicant/autosearch', '_blank', 'noopener'),
            }}
          >
            {t('autosearch.none')}
          </StatusLine>
        ) : (
          <StatusLine tone="info" icon="clock">
            {t('autosearch.wait')}
          </StatusLine>
        ))}
      <Card title={t('autosearch.title')} gap={14}>
        <p data-text-style="body" className="muted">
          {t('autosearch.text')}
        </p>
        <ol className="clean-list">
          {steps.map((s, i) => (
            <li key={s.t} className="cb-num-step" data-last={i === steps.length - 1 || undefined}>
              <span data-text-style="label" className="cb-task-n">
                {i + 1}
              </span>
              <span>
                <span data-text-style="label-lg" style={{ display: 'block' }}>
                  {s.t}
                </span>
                <span data-text-style="body-sm" className="muted">
                  {s.s}
                </span>
              </span>
            </li>
          ))}
        </ol>
        <div className="row-wrap">
          <Button size="md" icon="globe" href={url}>
            {t('autosearch.open')}
          </Button>
          <Button size="md" kind="ghost" onClick={() => saveProfile({ autosearch: 'waiting' })}>
            {t('autosearch.done')}
          </Button>
          <Button
            size="md"
            kind="transparent"
            onClick={() => {
              saveProfile({ autosearch: 'off' });
              toast(t('autosearch.skipped'));
            }}
          >
            {t('autosearch.noHh')}
          </Button>
        </div>
      </Card>
    </>
  );
}

export function AutosearchPage() {
  const { t } = useT('profile');
  return (
    <div className="stack-24">
      <PageHeader title={t('autosearch.title')} back="/vacancies" />
      <AutosearchCard />
    </div>
  );
}
