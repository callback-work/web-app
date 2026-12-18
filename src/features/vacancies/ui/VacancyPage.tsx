import { useEffect, useEffectEvent } from 'react';
import { useParams, useNavigate } from '@tanstack/react-router';
import { companyPath } from '@/features/company/model/company';
import { useQuery } from '@tanstack/react-query';
import {
  Avatar,
  Button,
  Laurels,
  TileIcon,
  Card,
  DotsMenu,
  Empty,
  ErrorLine,
  Icon,
  PageHeader,
  Skeleton,
  StatusLine,
  toast,
} from '@/shared/ui';
import type { IconName, MenuAction } from '@/shared/ui';
import { useT } from '@/shared/i18n';
import { useFormat } from '@/shared/lib/intl';
import { query } from '@/shared/api/client';
import { db } from '@/shared/api/db';
import type { Vacancy } from '@/shared/model/types';
import { lastEvent, useApplications } from '@/features/tracker/model/useTracker';
import {
  isAnalyzing,
  useAnalyzeVacancy,
  useHideVacancy,
  useSaveVacancy,
  useVacancies,
  useVacancy,
  verdict,
} from '../model/useVacancies';
import { NoModelLine } from '@/features/models/ui/NoModelLine';
import { useModelReady } from '@/features/models/model/store';
import { politeness } from '../model/politeness';
import { scoredKey, textOf } from '../api/vacancies.api';
import { profileFit } from '../model/rank';
import type { FitReason } from '../model/rank';
import { useProfile } from '@/features/profile/model/store';
import { placeLine } from '../model/placeLine';
import { Score } from './Score';

export function VacancyPage() {
  const { id } = useParams({ strict: false }) as { id: string };
  const { t } = useT('vacancies');
  const f = useFormat();
  const navigate = useNavigate();
  const q = useVacancy(id);
  const resumes = useQuery({
    queryKey: ['resumes'],
    queryFn: async () => query(() => db.resumes, { empty: () => [] }),
  });
  const save = useSaveVacancy();
  const hide = useHideVacancy();
  const ready = useModelReady();
  const analyze = useAnalyzeVacancy();
  const v0 = q.data;
  const analyzeQuick = useEffectEvent(() => {
    if (v0?.quick && textOf(v0) && ready && analyze.isIdle) {
      analyze.mutate(v0.id);
    }
  });
  useEffect(() => {
    analyzeQuick();
  }, [v0?.id, v0?.quick, ready]);

  if (q.isError) {
    return (
      <Card>
        <Empty
          icon="search"
          title={t('detail.notFound.title')}
          text={t('detail.notFound.text')}
          actions={
            <>
              <Button size="md" to="/vacancies">
                {t('detail.notFound.back')}
              </Button>
              <Button size="md" kind="ghost" onClick={async () => q.refetch()}>
                {t('common:retry')}
              </Button>
            </>
          }
        />
      </Card>
    );
  }
  const v = q.data;
  const noResume = resumes.isSuccess && resumes.data.length === 0;
  const analyzing = v !== undefined && (analyze.isPending || isAnalyzing(v.id));
  const main = resumes.data?.find((r) => r.main) ?? resumes.data?.[0];
  const stale =
    v !== undefined &&
    !v.quick &&
    Boolean(textOf(v)) &&
    Boolean(v.scoredWith) &&
    main !== undefined &&
    v.scoredWith !== scoredKey(main) &&
    !analyzing;
  const recheck =
    v !== undefined && !v.quick && Boolean(textOf(v)) && !noResume && ready && !analyzing && !stale;
  const skip = (x: Vacancy) =>
    hide.mutate(
      { id: x.id, hidden: true },
      {
        onSuccess: () => {
          toast(t('hidden', { title: x.title }), { icon: 'eyeOff' });
          void navigate({ to: '/vacancies' });
        },
      },
    );
  const items: MenuAction[] = v
    ? [
        ...(recheck
          ? [
              {
                label: t('detail.recheck'),
                icon: 'refresh' as const,
                onSelect: () => analyze.mutate(v.id),
              },
            ]
          : []),
        ...(v.applicationId
          ? []
          : [{ label: t('detail.skip'), icon: 'eyeOff' as const, onSelect: () => skip(v) }]),
      ]
    : [];

  return (
    <div className="stack-24">
      <PageHeader
        back="/vacancies"
        title={v?.title ?? <Skeleton w={280} h={32} />}
        sub={v ? `${v.company} · ${placeLine(v, t, f)}` : undefined}
        actions={
          v && (
            <>
              {!v.applicationId && (
                <Button
                  size="md"
                  kind="ghost"
                  icon={v.saved ? 'check' : undefined}
                  onClick={() => save.mutate({ id: v.id, saved: !v.saved })}
                >
                  {v.saved ? t('detail.savedBtn') : t('detail.save')}
                </Button>
              )}
              {!v.applicationId && !v.closed && (
                <Button size="md" to={`/adapt/${v.id}`}>
                  {t('prepare')}
                </Button>
              )}
              {items.length > 0 && (
                <DotsMenu
                  size="md"
                  kind="ghost"
                  label={t('detail.menu', { title: v.title })}
                  items={items}
                />
              )}
            </>
          )
        }
      />
      {v?.applicationId && (
        <StatusLine
          tone="info"
          icon="check"
          action={{ label: t('detail.openApp'), to: `/tracker/${v.applicationId}` }}
        >
          {t('detail.applied', { date: f.day(v.savedAt) })}
        </StatusLine>
      )}
      {v?.closed && (
        <StatusLine tone="warning" action={{ label: t('similar'), to: '/vacancies' }}>
          {t('tags.closed')}
        </StatusLine>
      )}
      {v?.quick && Boolean(textOf(v)) && !ready && <NoModelLine />}
      {stale && ready && (
        <StatusLine
          tone="info"
          icon="refresh"
          action={{ label: t('detail.rescore'), onClick: () => analyze.mutate(v.id) }}
        >
          {t('detail.stale')}
        </StatusLine>
      )}
      {analyzing && (
        <StatusLine tone="neutral" icon="spark">
          {t('detail.analyzing')}
        </StatusLine>
      )}
      {v?.quick && analyze.isError && (
        <ErrorLine
          text={t('detail.quickOnly')}
          onRetry={() => {
            analyze.reset();
            analyze.mutate(v.id);
          }}
        />
      )}
      <div className="split">
        <div className="stack-24">
          <Card gap={14} id="verdict">
            {v ? (
              noResume ? (
                <Empty
                  icon="doc"
                  title={t('detail.noResume.title')}
                  text={t('detail.noResume.text')}
                  actions={
                    <>
                      <Button size="md" to="/resumes" search={{ add: true }}>
                        {t('detail.noResume.add')}
                      </Button>
                      <Button
                        size="md"
                        kind="ghost"
                        onClick={() => save.mutate({ id: v.id, saved: true })}
                      >
                        {t('detail.noResume.saveNoScore')}
                      </Button>
                    </>
                  }
                />
              ) : (
                <Verdict v={v} approx={Boolean(v.quick)} />
              )
            ) : (
              <>
                <Skeleton w={120} h={48} />
                <Skeleton w="70%" />
                <Skeleton w="90%" h={12} />
                <Skeleton w="60%" h={12} />
              </>
            )}
          </Card>
          <Card
            title={t('detail.requirements')}
            gap={12}
            aside={
              v &&
              !noResume && (
                <span data-text-style="body-sm" className="muted">
                  {t('detail.haveCount', {
                    n: v.matched.length,
                    total: v.matched.length + v.gaps.length,
                  })}
                </span>
              )
            }
          >
            {v ? (
              noResume ? (
                <p data-text-style="body" className="muted">
                  {t('detail.reqCount', { n: v.requirements.length })}
                </p>
              ) : (
                <Requirements v={v} />
              )
            ) : (
              <>
                <Skeleton />
                <Skeleton mt={12} />
                <Skeleton mt={12} />
              </>
            )}
          </Card>
          {v && v.duties.length > 0 && (
            <Card title={t('detail.duties')} gap={8}>
              <ul data-text-style="body" className="prose-list">
                {v.duties.map((d) => (
                  <li key={d}>{d}</li>
                ))}
              </ul>
            </Card>
          )}
        </div>
        {v && (
          <div className="stack-24">
            <CompanyCard v={v} />
            <About v={v} />
          </div>
        )}
      </div>
    </div>
  );
}

const MISFIT: FitReason[] = ['otherCity', 'format', 'salaryLow', 'level', 'stop', 'employer'];

function Verdict({ v, approx }: { v: Vacancy; approx: boolean }) {
  const { t } = useT('vacancies');
  const f = useFormat();
  const critical = v.gaps.find((g) => g.critical);
  const inline = (s: string) =>
    /^[А-ЯЁA-Z][а-яёa-z]/.test(s) && !/^[A-Z]/.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : s;
  const toClose = v.gaps
    .toSorted((x, y) => Number(Boolean(y.critical)) - Number(Boolean(x.critical)))
    .slice(0, 2)
    .map((g) => inline(g.text));
  const age = f.daysBetween(v.postedAt);
  const fresh = age <= 3 ? 'fresh' : age > 14 ? 'old' : null;
  const apps = useApplications().data ?? [];
  const polite = politeness(v.company, apps);
  const profile = useProfile((p) => p);
  const misfit = profileFit(v, profile).reasons.filter(
    (
      r,
    ): r is Extract<
      FitReason,
      'otherCity' | 'format' | 'salaryLow' | 'level' | 'stop' | 'employer'
    > => MISFIT.includes(r),
  );
  const level = misfit.includes('stop') || misfit.includes('employer') ? 'low' : verdict(v.score);
  const before = apps
    .filter((a) => a.company === v.company && a.id !== v.applicationId && a.vacancyId !== v.id)
    .toSorted((x, y) => (lastEvent(y)?.at ?? '').localeCompare(lastEvent(x)?.at ?? ''));
  const last = before[0] && lastEvent(before[0]);
  const reasons: Array<{ key: string; text: string }> = [
    ...(level === 'mid' && toClose.length > 0
      ? [{ key: 'close', text: t('detail.reasons.close', { list: f.list(toClose) }) }]
      : []),
    ...(misfit.length > 0
      ? [
          {
            key: 'profile',
            text: t('detail.reasons.profile', {
              list: f.list(misfit.map((r) => t(`detail.misfit.${r}`))),
            }),
          },
        ]
      : []),
    ...(level === 'mid'
      ? []
      : [
          {
            key: 'critical',
            text: critical
              ? t('detail.reasons.critical', { gap: critical.text })
              : t('detail.reasons.noCritical'),
          },
        ]),
    ...(fresh
      ? [{ key: 'fresh', text: t(`detail.reasons.${fresh}`, { when: f.relDays(v.postedAt) }) }]
      : []),
    ...(polite
      ? [
          {
            key: 'polite',
            text: t(`detail.reasons.polite.${polite.source}`, {
              answered: polite.answered,
              total: polite.total,
            }),
          },
        ]
      : []),
    ...(last
      ? [
          {
            key: 'history',
            text: t('detail.reasons.history', {
              title: before[0].title,
              status: t(`common:stage.${last.status}`).toLowerCase(),
              date: f.day(last.at),
            }),
          },
        ]
      : []),
  ];
  const scores = (useVacancies().data ?? [])
    .map((x) => x.score)
    .filter((x): x is number => typeof x === 'number');
  const { score } = v;
  const above = score == null ? 0 : scores.filter((x) => x > score).length;
  const share =
    scores.length >= 4 && v.score != null
      ? Math.max(1, Math.ceil(((above + 1) / scores.length) * 100))
      : 100;
  const top = level === 'high' ? (share <= 10 ? 10 : share <= 25 ? 25 : null) : null;
  const matched = t('detail.reasons.matched', {
    n: v.matched.length,
    total: v.matched.length + v.gaps.length,
  });
  return (
    <>
      <Score value={v.score} approx={approx} size="lg" />
      <h2 data-text-style="heading-sm" className="cb-verdict-title">
        {t(`detail.verdict.${level}`)}
      </h2>
      {top ? (
        <div className="cb-laurel-line">
          <Laurels>
            <span data-text-style="label">{t('detail.top', { n: top })}</span>
          </Laurels>
          <div className="cb-laurel-text">
            <span data-text-style="label-lg">{t('detail.topTitle')}</span>
            <span data-text-style="body-sm" className="muted">
              {matched}
            </span>
          </div>
        </div>
      ) : (
        <p data-text-style="body" className="muted">
          {matched}
        </p>
      )}
      {reasons.length > 0 && (
        <ul data-text-style="body" className="prose-list">
          {reasons.map((r) => (
            <li key={r.key}>{r.text}</li>
          ))}
        </ul>
      )}
    </>
  );
}

function Requirements({ v }: { v: Vacancy }) {
  const { t } = useT('vacancies');
  const rows = [
    ...v.matched.map((m) => ({ text: m, state: 'have' as const })),
    ...v.gaps.filter((g) => g.partly).map((g) => ({ text: g.text, state: 'partly' as const })),
    ...v.gaps
      .filter((g) => !g.partly)
      .map((g) => ({ text: g.text, state: g.critical ? ('missing' as const) : ('nice' as const) })),
  ];
  const tone = {
    have: 'var(--color-green-accent-700)',
    partly: 'var(--amber-text)',
    missing: 'var(--color-red-accent-700)',
    nice: 'var(--amber-text)',
  };
  const icon = { have: 'check', partly: 'alert', missing: 'close', nice: 'alert' } as const;
  return (
    <ul className="clean-list">
      {rows.map((r, i) => (
        <li key={r.text} className="cb-req" data-last={i === rows.length - 1 || undefined}>
          <TileIcon name={icon[r.state]} size="xs" color={tone[r.state]} />
          <span className="cb-req-text">
            <span data-text-style="body">{r.text}</span>
            {v.evidence?.[r.text] && (
              <span data-text-style="body-sm" className="muted">
                {v.evidence[r.text]}
              </span>
            )}
          </span>
          <span data-text-style="body-sm" className="muted">
            {t(`detail.${r.state === 'nice' ? 'missing' : r.state}`)}
          </span>
        </li>
      ))}
    </ul>
  );
}

function CompanyCard({ v }: { v: Vacancy }) {
  const { t } = useT('vacancies');
  const apps = useApplications().data ?? [];
  const polite = politeness(v.company, apps);
  const mine = apps.filter((a) => a.company === v.company).length;
  return (
    <Card gap={16}>
      <div className="cb-company-head">
        <Avatar name={v.company} size="lg" />
        <div className="cb-company-name">
          <span data-text-style="title-md" className="truncate">
            {v.company}
          </span>
          <span data-text-style="body-sm" className="muted">
            {v.source === 'manual'
              ? t('detail.byHand')
              : t('detail.onSource', { source: t(`common:source.${v.source}`) })}
          </span>
        </div>
        <Button kind="ghost" to={companyPath(v.company)}>
          {t('common:open')}
        </Button>
      </div>
      <div className="cb-stat-pair">
        <div>
          <span data-text-style="title-lg">
            {polite ? `${Math.round((polite.answered / polite.total) * 100)} %` : '—'}
          </span>
          <span data-text-style="body-sm" className="muted">
            {polite ? t(`detail.answersCaption.${polite.source}`) : t('detail.answersNone')}
          </span>
        </div>
        <span className="cb-stat-rule" aria-hidden="true" />
        <div>
          <span data-text-style="title-lg">{mine}</span>
          <span data-text-style="body-sm" className="muted">
            {t('detail.yoursCaption', { count: mine })}
          </span>
        </div>
      </div>
    </Card>
  );
}

function About({ v }: { v: Vacancy }) {
  const { t } = useT('vacancies');
  const f = useFormat();
  const salary = placeLine({ ...v, city: '' }, t, f);
  const facts: Array<{ icon: IconName; label: string; value: string }> = [
    { icon: 'wallet', label: t('detail.facts.salary'), value: salary },
    ...(v.city
      ? [
          {
            icon: 'globe' as const,
            label: t('detail.facts.place'),
            value: `${v.city}, ${t(`common:format.${v.format}`).toLowerCase()}`,
          },
        ]
      : []),
    { icon: 'clock', label: t('detail.facts.posted'), value: f.cap(f.relDays(v.postedAt)) },
    { icon: 'link', label: t('detail.facts.source'), value: t(`common:source.${v.source}`) },
  ];
  return (
    <Card title={t('detail.about')} gap={16}>
      <dl className="cb-fact-grid">
        {facts.map((x) => (
          <div key={x.label}>
            <dt className="row" style={{ gap: 6 }}>
              <Icon name={x.icon} size="xs" />
              <span data-text-style="body-sm" className="muted">
                {x.label}
              </span>
            </dt>
            <dd data-text-style="label-lg">{x.value}</dd>
          </div>
        ))}
      </dl>
      {v.url && (
        <div>
          <Button kind="ghost" icon="link" href={v.url}>
            {v.source === 'site'
              ? t('detail.openSite')
              : t('detail.openSource', { source: t(`common:source.${v.source}`) })}
          </Button>
        </div>
      )}
    </Card>
  );
}
