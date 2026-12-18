import { useState } from 'react';
import type { ReactNode } from 'react';
import { useNavigate, useSearch } from '@tanstack/react-router';
import {
  Badge,
  Button,
  ButtonBase,
  Card,
  Hint,
  Icon,
  InfoRow,
  Logo,
  SelectField,
  Separator,
  Skeleton,
  StatusLine,
  SwitchRow,
  toast,
} from '@/shared/ui';
import { useExtension } from '../model/presence';
import { useT } from '@/shared/i18n';
import { useFormat } from '@/shared/lib/intl';
import { useAttentionCount } from '@/features/tracker/model/useTracker';
import { useAddVacancy, useVacancies } from '@/features/vacancies/model/useVacancies';
import { notify, permission, requestPermission } from '@/features/notifications/model/notify';
import { mailboxName, useMail } from '@/features/mail/model/store';
import { useIsPro } from '@/features/billing/model/plan';
import { usePackageTexts } from '@/features/adaptation/model/package';

type Sc =
  | 'vacancy'
  | 'habr'
  | 'site'
  | 'notVacancy'
  | 'saved'
  | 'resume'
  | 'hidden'
  | 'insert'
  | 'marks'
  | 'sync'
  | 'states'
  | 'background'
  | 'icon'
  | 'notify';
const ALL: Sc[] = [
  'vacancy',
  'habr',
  'site',
  'notVacancy',
  'saved',
  'resume',
  'hidden',
  'insert',
  'marks',
  'sync',
  'states',
  'background',
  'icon',
  'notify',
];
const PAGE_URL: Record<Sc, string> = {
  vacancy: 'hh.ru/vacancy/104223871',
  habr: 'career.habr.com/vacancies/1000145678',
  site: 'jobs.alfalab.ru/junior-data-analyst',
  notVacancy: 'hh.ru/search/vacancy?text=аналитик',
  saved: 'hh.ru/vacancy/000001',
  resume: 'hh.ru/resume/7f3a21',
  hidden: 'hh.ru/resume/7f3a21',
  insert: 'hh.ru/applicant/vacancy_response?vacancyId=104223871',
  marks: 'hh.ru/search/vacancy?text=аналитик+данных',
  sync: 'hh.ru/applicant/negotiations',
  states: 'hh.ru',
  background: 'hh.ru/applicant/negotiations',
  icon: 'callback.app/today',
  notify: 'callback.app/today',
};

const CAPTURE: Partial<Record<Sc, { company: string; source: 'hh' | 'habr' | 'site' }>> = {
  vacancy: { company: 'Облачные системы', source: 'hh' },
  habr: { company: 'Облачные системы', source: 'habr' },
  site: { company: 'Alfalab', source: 'site' },
};

export function ExtensionPage() {
  const { t } = useT('extension');
  const navigate = useNavigate();
  const search = useSearch({ strict: false }) as { sc?: Sc };
  const sc: Sc = search.sc && ALL.includes(search.sc) ? search.sc : 'vacancy';
  const attention = useAttentionCount();
  return (
    <div className="cb-bare-inner">
      <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
        <div className="stack-8">
          <h1 data-text-style="heading-lg" data-page-title tabIndex={-1}>
            {t('title')}
          </h1>
          <p data-text-style="body" className="muted">
            {t('sub')}
          </p>
        </div>
        <Button size="md" kind="ghost" icon="back" to="/today">
          {t('back')}
        </Button>
      </div>
      <Install />
      <h2 data-text-style="heading-sm">{t('mockTitle')}</h2>
      <div style={{ maxWidth: 360 }}>
        <SelectField<Sc>
          label={t('scenario')}
          value={sc}
          onChange={(v) => {
            void navigate({
              to: '/extension',
              search: { sc: v },
              replace: true,
              resetScroll: false,
            });
          }}
          options={ALL.map((v) => ({ value: v, label: t(`sc.${v}`) }))}
        />
      </div>
      <div className="cb-browser" aria-label={t('title')}>
        <div className="cb-browser-tabs" aria-hidden="true">
          <span className="cb-browser-tab" data-on={sc === 'icon' || sc === 'notify' || undefined}>
            <Logo size={14} />
            {attention ? `(${attention}) ` : ''}Callback
          </span>
          <span
            className="cb-browser-tab"
            data-on={!(sc === 'icon' || sc === 'notify') || undefined}
          >
            {sc === 'icon' || sc === 'notify' ? 'hh.ru' : PAGE_URL[sc].split('/')[0]}
          </span>
        </div>
        <div className="cb-browser-bar">
          <span data-text-style="body-sm" className="cb-browser-url muted">
            {PAGE_URL[sc]}
          </span>
          <span className="cb-ext-icon" aria-hidden="true">
            <Icon name="puzzle" size="sm" />
            {attention > 0 && (
              <span data-text-style="label-sm" className="cb-ext-badge">
                {attention}
              </span>
            )}
          </span>
        </div>
        <div className="cb-browser-page">
          <Page sc={sc} />
          {!['insert', 'marks', 'states', 'notify'].includes(sc) && (
            <div className="cb-ext-pop-wrap">
              <Popup sc={sc} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function Install() {
  const { t } = useT('extension');
  const ext = useExtension();
  if (ext.installed) {
    return (
      <StatusLine tone="success" icon="check">
        {ext.version ? t('install.on', { version: ext.version }) : t('install.onDemo')}
      </StatusLine>
    );
  }
  const steps = t('install.steps', { returnObjects: true }) as Array<{ t: string; s: string }>;
  return (
    <Card title={t('install.title')} gap={8}>
      <p data-text-style="body" className="muted">
        {t('install.text')}
      </p>
      <ol className="clean-list">
        {steps.map((s, i) => (
          <li key={s.t} className="cb-num-step" data-last={i === steps.length - 1 || undefined}>
            <span data-text-style="label" className="cb-task-n" style={{ background: 'var(--bg)' }}>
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
    </Card>
  );
}

function Popup({ sc }: { sc: Sc }) {
  const { t } = useT('extension');
  const f = useFormat();
  const navigate = useNavigate();
  const add = useAddVacancy();
  const vacancies = useVacancies().data ?? [];
  const lastCheck = useMail((s) => s.lastCheck);
  const mailStatus = useMail((s) => s.status);
  const mailbox = useMail((s) => mailboxName(s.address));
  const pro = useIsPro();
  const attention = useAttentionCount();
  const [bg, setBg] = useState(true);
  const savedV = vacancies.find((v) => v.id === 'v-alfa');
  const head = <div data-text-style="label-lg">Junior Data Analyst</div>;
  let body: ReactNode = null;
  const capture = CAPTURE[sc];
  if (capture) {
    body = (
      <>
        {head}
        <div data-text-style="body-sm" className="muted">
          {capture.company} · Москва · {t(`common:source.${capture.source}`)}
        </div>
        <div className="row" style={{ alignItems: 'baseline' }}>
          <span data-text-style="heading-sm">≈79</span>
          <span data-text-style="body-sm" className="muted">
            {t('outOf')} · {t('quick')}
          </span>
        </div>
        <ul data-text-style="body-sm" className="muted prose-list">
          <li>{t('matched', { list: f.list(['SQL', 'Python', 'Excel']) })}</li>
          <li>{t('missing', { list: 'A/B' })}</li>
        </ul>
        <Button
          size="md"
          fullWidth
          loading={add.isPending}
          onClick={() =>
            add.mutate(`https://${PAGE_URL[sc]}`, {
              onSuccess: (v) =>
                toast(t('sent'), {
                  tone: 'success',
                  action: {
                    label: t('openAnalysis'),
                    onClick: () => {
                      void navigate({ to: `/vacancies/${v.id}` });
                    },
                  },
                }),
              onError: () => toast(t('already', { score: 79 })),
            })
          }
        >
          {t('send')}
        </Button>
      </>
    );
  } else if (sc === 'notVacancy') {
    body = (
      <>
        <div data-text-style="label-lg">{t('noVacancy')}</div>
        <p data-text-style="body-sm" className="muted">
          {t('noVacancyText')}
        </p>
        <div className="row">
          <Button kind="ghost">{t('parseSelection')}</Button>
        </div>
      </>
    );
  } else if (sc === 'saved') {
    body = (
      <>
        {head}
        <div data-text-style="body-sm" className="muted">
          Альфа Лаб · Москва
        </div>
        <StatusLine
          tone="success"
          icon="check"
          action={{ label: t('open'), to: '/vacancies/v-alfa' }}
        >
          {t('already', { score: savedV?.score ?? 86 })}
        </StatusLine>
      </>
    );
  } else if (sc === 'resume') {
    body = (
      <>
        <div data-text-style="label-lg">
          {t('resumeTitle', { title: 'Junior аналитик данных' })}
        </div>
        <p data-text-style="body-sm" className="muted">
          {t('resumeText')}
        </p>
        <Button
          size="md"
          fullWidth
          onClick={() => {
            toast(t('resumeSent'), { tone: 'success' });
            void navigate({ to: '/resumes/r-main', search: { parsed: true } });
          }}
        >
          {t('send')}
        </Button>
      </>
    );
  } else if (sc === 'hidden') {
    body = (
      <>
        <div data-text-style="label-lg">{t('hiddenTitle')}</div>
        <p data-text-style="body-sm" className="muted">
          {t('hiddenText')}
        </p>
        <div className="row">
          <Button kind="ghost" icon="download" href="https://hh.ru/applicant/resumes">
            {t('download')}
          </Button>
        </div>
      </>
    );
  } else if (sc === 'sync') {
    body = (
      <>
        <div data-text-style="label-lg">{t('syncTitle')}</div>
        <div>
          <InfoRow
            icon="plus"
            title={t('syncNew')}
            text={t('syncNewText')}
            right={<span data-text-style="title-lg">3</span>}
          />
          <InfoRow
            icon="refresh"
            title={t('syncChanged')}
            text={t('syncChangedText')}
            right={<span data-text-style="title-lg">1</span>}
          />
          <InfoRow
            icon="check"
            title={t('syncSame')}
            right={<span data-text-style="title-lg">10</span>}
            last
          />
        </div>
        {pro ? (
          <Button size="md" fullWidth onClick={() => toast(t('synced'), { tone: 'success' })}>
            {t('send')}
          </Button>
        ) : (
          <StatusLine tone="info" action={{ label: t('billing:gate.plans'), to: '/plans' }}>
            {t('syncPro')}
          </StatusLine>
        )}
        <p data-text-style="body-sm" className="muted">
          {t('syncNote')}
        </p>
      </>
    );
  } else if (sc === 'background') {
    body =
      mailStatus === 'expired' ? (
        <>
          <SwitchRow label={t('bg')} checked={bg} onChange={(v) => setBg(v)} />
          <StatusLine tone="warning" action={{ label: t('confirm'), to: '/mail/connect' }}>
            {t('bgExpired', { mailbox })}
          </StatusLine>
        </>
      ) : (
        <>
          <SwitchRow
            label={t('bg')}
            description={t('bgText')}
            checked={bg}
            onChange={(v) => setBg(v)}
          />
          <Separator />
          <div className="row">
            <span data-text-style="body-sm" className="muted" style={{ flex: 1 }}>
              {lastCheck ? t('bgLast', { time: f.time(lastCheck) }) : t('bgNever')}
            </span>
            <Button kind="ghost">{t('checkNow')}</Button>
          </div>
        </>
      );
  } else if (sc === 'icon') {
    return (
      <div className="cb-ext-menu">
        <ButtonBase
          type="button"
          className="cb-ext-menu-item"
          onClick={() => {
            void navigate({ to: '/today' });
          }}
        >
          <Icon name="arrow" size="sm" />
          <span data-text-style="body" style={{ flex: 1 }}>
            {t('iconMenu.open')}
          </span>
          {attention > 0 && (
            <Badge variant="warning">{t('iconMenu.tasks', { n: attention })}</Badge>
          )}
        </ButtonBase>
        <ButtonBase
          type="button"
          className="cb-ext-menu-item"
          onClick={() => {
            void navigate({ to: '/tracker' });
          }}
        >
          <Icon name="phone" size="sm" />
          <span data-text-style="body">{t('iconMenu.call')}</span>
        </ButtonBase>
        {lastCheck && (
          <div data-text-style="body-sm" className="muted cb-ext-menu-foot">
            {t('iconMenu.last', { time: f.time(lastCheck) })}
          </div>
        )}
      </div>
    );
  }
  return (
    <div className="cb-ext-pop">
      <div className="cb-ext-pop-head">
        <Logo size={24} />
        <span data-text-style="label-lg" style={{ flex: 1 }}>
          Callback
        </span>
        <Hint label={t('help')}>
          <Button kind="transparent" square icon="help" aria-label={t('help')} to="/help" />
        </Hint>
      </div>
      <div className="stack" style={{ gap: 14 }}>
        {body}
      </div>
    </div>
  );
}

const INSERT_VACANCY = 'v-alfa';

function InsertPage() {
  const { t } = useT('extension');
  const texts = usePackageTexts(INSERT_VACANCY);
  const [values, setValues] = useState<Record<'cover' | 'why', string>>({ cover: '', why: '' });
  const fields = [
    {
      id: 'cover' as const,
      label: t('cover'),
      rows: 5,
      block: t('block.cover'),
      text: texts?.cover,
    },
    { id: 'why' as const, label: t('why'), rows: 3, block: t('block.why'), text: texts?.qa[0]?.a },
  ];
  return (
    <div className="cb-hh stack">
      <div data-text-style="heading-sm">{t('insertTitle', { title: 'Junior Data Analyst' })}</div>
      {!texts && (
        <StatusLine tone="info" action={{ label: t('prepare'), to: `/adapt/${INSERT_VACANCY}` }}>
          {t('noPackage', { company: 'Альфа Лаб' })}
        </StatusLine>
      )}
      {fields.map((x) => (
        <div key={x.id} className="cb-hh-field" data-active={(texts && !values[x.id]) || undefined}>
          <span data-text-style="label">{x.label}</span>
          <textarea
            data-text-style="body"
            value={values[x.id]}
            placeholder={t('empty')}
            rows={x.rows}
            aria-label={x.label}
            onChange={(e) => setValues((v) => ({ ...v, [x.id]: e.target.value }))}
          />
          {x.text && (
            <div className="row-wrap">
              <Logo size={18} />
              <Button
                icon="copy"
                onClick={() => setValues((v) => ({ ...v, [x.id]: x.text ?? '' }))}
              >
                {values[x.id] ? t('insertAgain') : t('insertBtn')}
              </Button>
              <span data-text-style="body-sm" className="muted">
                {t('insertFrom', { block: x.block })}
              </span>
            </div>
          )}
        </div>
      ))}
      <p data-text-style="body-sm" className="muted">
        {t('insertNote')}
      </p>
    </div>
  );
}

function Page({ sc }: { sc: Sc }) {
  const { t } = useT('extension');
  const [perm, setPerm] = useState(permission());
  if (sc === 'insert') {
    return <InsertPage />;
  }
  if (sc === 'marks') {
    const items: Array<[string, string, number | null, boolean]> = [
      ['Junior Data Analyst', 'Альфа Лаб · Москва', 86, true],
      ['Аналитик данных', 'Город Сервис · Санкт-Петербург', 71, false],
      ['Менеджер по продажам', 'Ритейл Медиа · Москва', null, false],
      ['Junior Product Analyst', 'Северный код · удалённо', 81, true],
    ];
    return (
      <div className="cb-hh stack-12">
        {items.map(([title, sub, n, fresh]) => (
          <div key={title} className="cb-hh-item">
            <div style={{ flex: 1 }}>
              <div data-text-style="label-lg">{title}</div>
              <div data-text-style="body-sm" className="muted">
                {sub}
              </div>
            </div>
            {n != null && (
              <span className="cb-ext-mark">
                <Logo size={18} />
                <span data-text-style="label">
                  {n} {t('outOf')}
                </span>
                {fresh && <Badge variant="info">{t('fresh')}</Badge>}
              </span>
            )}
          </div>
        ))}
      </div>
    );
  }
  if (sc === 'states') {
    const states = t('states', { returnObjects: true }) as Array<{
      t: string;
      s: string;
      b: string;
    }>;
    return (
      <div className="cb-ext-grid">
        {states.map((s, i) => (
          <div key={s.t} className="cb-ext-pop">
            <div className="cb-ext-pop-head">
              <Logo size={24} />
              <span data-text-style="label-lg">Callback</span>
            </div>
            <div className="stack-8">
              <div data-text-style="label-lg">{s.t}</div>
              <p data-text-style="body-sm" className="muted">
                {s.s}
              </p>
              <div className="row">
                <Button kind={i < 3 ? 'primary' : 'ghost'} to={i === 0 ? '/today' : undefined}>
                  {s.b}
                </Button>
              </div>
            </div>
          </div>
        ))}
      </div>
    );
  }
  if (sc === 'notify') {
    const notes = t('notes', { returnObjects: true }) as Array<{ t: string; s: string; b: string }>;
    return (
      <div className="cb-hh stack">
        {perm === 'denied' && (
          <StatusLine tone="warning" icon="bell" action={{ label: t('help'), to: '/help' }}>
            {t('notifyDenied')}
          </StatusLine>
        )}
        {notes.map((n) => (
          <div key={n.t} className="cb-sysnote">
            <Logo size={32} />
            <div className="stack-8" style={{ gap: 4, flex: 1 }}>
              <span data-text-style="label">{n.t}</span>
              <span data-text-style="body-sm" className="muted">
                {n.s}
              </span>
              <div className="row">
                <Button kind="ghost" to="/today">
                  {n.b}
                </Button>
              </div>
            </div>
          </div>
        ))}
        <div className="row">
          <Button
            icon="bell"
            onClick={async () => {
              const p = perm === 'granted' ? perm : await requestPermission();
              setPerm(p);
              if (p === 'granted') {
                notify(notes[0].t, notes[0].s);
              }
            }}
          >
            {t('notifyReal')}
          </Button>
        </div>
      </div>
    );
  }
  return (
    <div className="cb-hh stack" aria-hidden="true">
      <Skeleton w="40%" h={24} r={8} />
      <Skeleton w="90%" />
      <Skeleton w="85%" />
      <Skeleton w="70%" />
      <Skeleton h={160} r={16} mt={8} />
    </div>
  );
}
