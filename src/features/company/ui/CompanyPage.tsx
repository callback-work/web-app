import { useState } from 'react';
import { useParams } from '@tanstack/react-router';
import {
  Badge,
  Button,
  Card,
  DotsMenu,
  Empty,
  Field,
  InfoRow,
  NavList,
  NavRow,
  PageHeader,
  RadioRows,
  Segmented,
  SkeletonRows,
  StageBadge,
  toast,
} from '@/shared/ui';
import { useT } from '@/shared/i18n';
import { useFormat } from '@/shared/lib/intl';
import type { Application, Vacancy } from '@/shared/model/types';
import { useApplications } from '@/features/tracker/model/useTracker';
import { useVacancies } from '@/features/vacancies/model/useVacancies';
import { useDebriefs } from '@/features/events/model/debrief';
import { factsFor } from '@/features/memory/model/facts';
import { useFacts } from '@/features/memory/model/useFacts';
import { NextMove, People } from '@/features/targets/ui/TargetBlocks';
import {
  addTarget,
  removeTarget,
  updateTarget,
  useTargetOf,
} from '@/features/targets/model/targets';
import type { Target, Tier } from '@/features/targets/model/targets';
import { companyAsks, companyMoments, companyStats, sameCompany } from '../model/company';
import type { CompanyStats, Moment } from '../model/company';
import { useIsPro } from '@/features/billing/model/plan';

const TIERS: Tier[] = ['dream', 'good', 'backup'];

export function CompanyPage() {
  const { name } = useParams({ strict: false }) as { name: string };
  const company = decodeURIComponent(name);
  const { t } = useT('company');
  const apps = useApplications();
  const vq = useVacancies();
  const debriefs = useDebriefs();
  const target = useTargetOf(company);
  const mine = (apps.data ?? []).filter((a) => sameCompany(a.company, company));
  const jobs = (vq.data ?? []).filter((v) => sameCompany(v.company, company) && !v.hidden);
  const loading = apps.isPending || vq.isPending;
  if (!loading && mine.length === 0 && jobs.length === 0 && !target) {
    return (
      <Empty
        icon="search"
        title={t('notFound', { company })}
        text={t('notFoundText')}
        actions={
          <Button size="md" to="/vacancies">
            {t('toVacancies')}
          </Button>
        }
      />
    );
  }
  const title = mine[0]?.company ?? jobs[0]?.company ?? target?.company ?? company;
  const s = companyStats(mine, debriefs);
  return (
    <div className="stack-24">
      <PageHeader
        back
        title={title}
        sub={target ? t('sub.target', { tier: t(`targets:tier.${target.tier}`) }) : t('sub.plain')}
        actions={
          target ? (
            <DotsMenu
              size="md"
              kind="ghost"
              label={t('menu', { company: title })}
              items={[
                {
                  label: t('targets:remove'),
                  danger: true,
                  onSelect: () => {
                    removeTarget(target.id);
                    toast(t('targets:removed', { company: title }));
                  },
                },
              ]}
            />
          ) : undefined
        }
      />
      {loading ? (
        <Card>
          <SkeletonRows n={3} avatar={false} />
        </Card>
      ) : (
        <Summary s={s} jobs={jobs.length} />
      )}
      <div className="split">
        <div className="stack-24">
          <History apps={mine} target={target} />
          <Asks jobs={jobs} />
        </div>
        <div className="stack-24">
          {target ? <TargetCard x={target} /> : <MakeTarget company={title} />}
          {target && <People x={target} />}
          {target && <NextMove x={target} />}
          <Where apps={mine} jobs={jobs} target={target} />
        </div>
      </div>
    </div>
  );
}

function Summary({ s, jobs }: { s: CompanyStats; jobs: number }) {
  const { t } = useT('company');
  const f = useFormat();
  const parts: string[] = [];
  if (s.applied) {
    parts.push(
      `${
        t('sum.applied', { count: s.applied }) +
        (s.answered
          ? t(s.answered === 1 ? 'sum.answeredOne' : 'sum.answered', {
              n: s.answered,
              of: s.applied,
              days: s.waitDays === undefined ? '' : t('common:days', { count: s.waitDays }),
            })
          : t('sum.silent'))
      }.`,
    );
    if (s.furthest && s.furthest !== 'sent') {
      parts.push(
        `${
          t('sum.furthest', { stage: t(`common:stage.${s.furthest}`) }) +
          (s.offers ? t('sum.offer') : s.rejects ? t('sum.reject') : s.active ? t('sum.going') : '')
        }.`,
      );
    }
    if (s.asked.length > 0) {
      parts.push(t('sum.asked', { list: f.list(s.asked) }));
    }
  } else {
    parts.push(jobs ? t('sum.notYet', { count: jobs }) : t('sum.nothing'));
  }
  const kpis = [
    { label: t('kpi.applied'), value: f.number(s.applied) },
    {
      label: t('kpi.answered'),
      value: s.applied ? t('kpi.of', { n: s.answered, of: s.applied }) : '—',
    },
    {
      label: t('kpi.wait'),
      value: s.waitDays === undefined ? '—' : t('common:days', { count: s.waitDays }),
    },
    { label: t('kpi.furthest'), value: s.furthest ? t(`common:stage.${s.furthest}`) : '—' },
  ];
  return (
    <Card title={t('sum.title')} gap={16}>
      <p data-text-style="body-lg">{parts.join(' ')}</p>
      <dl className="cb-company-kpis">
        {kpis.map((k) => (
          <div key={k.label}>
            <dt data-text-style="body-sm" className="muted">
              {k.label}
            </dt>
            <dd data-text-style="heading-sm">{k.value}</dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}

const MOMENT_ICON = {
  status: 'tracker',
  debrief: 'refresh',
  message: 'chat',
  reply: 'mail',
  target: 'star',
} as const;

function History({ apps, target }: { apps: Application[]; target?: Target }) {
  const { t } = useT('company');
  const f = useFormat();
  const debriefs = useDebriefs();
  const [all, setAll] = useState(false);
  const moments = companyMoments(apps, debriefs, target);
  const shown = all ? moments : moments.slice(0, 6);
  const many = new Set(apps.map((a) => a.id)).size > 1;
  const title = (m: Moment) => {
    if (m.kind === 'status') {
      return t(`common:stage.${m.status}`) + (many ? ` · ${m.title}` : '');
    }
    if (m.kind === 'debrief') {
      return t('history.debrief', { how: t(`events:after.${m.source}`) });
    }
    if (m.kind === 'target') {
      return t('history.target', { tier: t(`targets:tier.${m.title}`) });
    }
    return t(`history.${m.kind}`, { name: m.title });
  };
  return (
    <Card title={t('history.title')} gap={8}>
      {shown.length > 0 ? (
        <div>
          {shown.map((m, i) => (
            <InfoRow
              key={`${m.kind}${m.at}${m.title}`}
              icon={MOMENT_ICON[m.kind]}
              title={title(m)}
              last={i === shown.length - 1}
              text={
                <>
                  {f.cap(f.dayTime(m.at))}
                  {m.kind === 'status' && m.source && ` · ${t(`tracker:card.source.${m.source}`)}`}
                  {m.quote && (
                    <blockquote
                      data-text-style="body-sm"
                      className="cb-quote"
                      style={{ marginTop: 8 }}
                    >
                      {m.quote}
                    </blockquote>
                  )}
                </>
              }
              right={
                many && m.appId && m.kind === 'status' ? (
                  <Button kind="transparent" to={`/tracker/${m.appId}`}>
                    {t('common:open')}
                  </Button>
                ) : undefined
              }
            />
          ))}
        </div>
      ) : (
        <p data-text-style="body" className="muted">
          {t('history.empty')}
        </p>
      )}
      {moments.length > 6 && (
        <div className="row">
          <Button kind="transparent" onClick={() => setAll((v) => !v)}>
            {all ? t('history.less') : t('history.all', { count: moments.length })}
          </Button>
        </div>
      )}
    </Card>
  );
}

function Asks({ jobs }: { jobs: Vacancy[] }) {
  const { t } = useT('company');
  const { facts } = useFacts();
  const asks = companyAsks(jobs).map((a) => ({
    ...a,
    backed: a.has || factsFor(facts, a.text).length > 0,
  }));
  if (asks.length === 0) {
    return null;
  }
  const missing = asks.filter((a) => !a.backed);
  return (
    <Card title={t('asks.title')} gap={12}>
      <div className="row-wrap" style={{ gap: 6 }}>
        {asks.map((a) => (
          <Badge key={a.text} variant={a.backed ? 'success' : 'warning'}>
            {a.text}
          </Badge>
        ))}
      </div>
      <p data-text-style="body-sm" className="muted">
        {missing.length > 0 ? t('asks.missing', { count: missing.length }) : t('asks.allBacked')}
      </p>
      {missing.length > 0 && (
        <div className="row">
          <Button kind="ghost" icon="memory" to="/memory">
            {t('asks.toMemory')}
          </Button>
        </div>
      )}
    </Card>
  );
}

function TargetCard({ x }: { x: Target }) {
  const { t } = useT('company');
  return (
    <Card title={t('target.title')} gap={12}>
      <Segmented<Tier>
        stretch
        label={t('targets:tierLabel')}
        value={x.tier}
        onChange={(tier) => updateTarget(x.id, { tier })}
        items={TIERS.map((k) => ({ value: k, label: t(`targets:tierShort.${k}`) }))}
      />
      <p data-text-style="body-sm" className="muted">
        {t(`targets:tierHint.${x.tier}`)}
      </p>
    </Card>
  );
}

function MakeTarget({ company }: { company: string }) {
  const { t } = useT('company');
  const pro = useIsPro();
  const [tier, setTier] = useState<Tier>('good');
  return (
    <Card title={t('target.title')} gap={12}>
      <p data-text-style="body" className="muted">
        {t('target.text')}
      </p>
      {pro ? (
        <>
          <RadioRows<Tier>
            label={t('targets:tierLabel')}
            value={tier}
            onChange={(v) => setTier(v)}
            items={TIERS.map((k) => ({
              value: k,
              title: t(`targets:tier.${k}`),
              text: t(`targets:tierHint.${k}`),
            }))}
          />
          <div className="row">
            <Button
              icon="star"
              onClick={() => {
                addTarget(company, tier);
                toast(t('target.added'), { tone: 'success' });
              }}
            >
              {t('target.add')}
            </Button>
          </div>
        </>
      ) : (
        <div className="row">
          <Button kind="ghost" to="/plans">
            {t('target.pro')}
          </Button>
        </div>
      )}
    </Card>
  );
}

function Where({ apps, jobs, target }: { apps: Application[]; jobs: Vacancy[]; target?: Target }) {
  const { t } = useT('company');
  const [careers, setCareers] = useState(target?.careers ?? '');
  return (
    <Card title={t('where.title')} gap={12}>
      {jobs.length > 0 || apps.length > 0 ? (
        <NavList>
          {jobs.map((v, i) => (
            <NavRow
              key={v.id}
              icon="vacancies"
              title={v.title}
              sub={t('where.job', { source: t(`common:source.${v.source}`), score: v.score })}
              last={i === jobs.length - 1 && apps.length === 0}
              to={`/vacancies/${v.id}`}
            />
          ))}
          {apps.map((a, i) => (
            <NavRow
              key={a.id}
              icon="tracker"
              title={a.title}
              sub={a.archived ? t('where.archived') : t('where.app')}
              last={i === apps.length - 1}
              meta={<StageBadge status={a.status} />}
              to={`/tracker/${a.id}`}
            />
          ))}
        </NavList>
      ) : (
        <p data-text-style="body" className="muted">
          {t('where.none')}
        </p>
      )}
      {target && (
        <div className="row" style={{ alignItems: 'flex-end' }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <Field
              label={t('where.careers')}
              placeholder="https://"
              value={careers}
              onChange={(e) => setCareers(e.target.value)}
              onBlur={() =>
                careers.trim() !== (target.careers ?? '') &&
                updateTarget(target.id, { careers: careers.trim() || undefined })
              }
            />
          </div>
          {target.careers && (
            <Button kind="ghost" size="md" icon="link" href={target.careers}>
              {t('common:open')}
            </Button>
          )}
        </div>
      )}
    </Card>
  );
}
