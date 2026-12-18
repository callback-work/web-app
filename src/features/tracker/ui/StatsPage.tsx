import { useMemo, useState } from 'react';
import type { CSSProperties } from 'react';
import {
  Badge,
  Bar,
  Card,
  Donut,
  DotGrid,
  Empty,
  Button,
  MetricTile,
  PageHeader,
  QueryView,
  RangeBar,
  Ring,
  Segmented,
  SkeletonRows,
  SparkBars,
  StatusLine,
  Table,
  TableBody,
  TableData,
  TableHead,
  TableHeading,
  TableRow,
} from '@/shared/ui';
import { useT } from '@/shared/i18n';
import { useFormat } from '@/shared/lib/intl';
import type { AppStatus, Application, Source } from '@/shared/model/types';
import { firstSent, useApplications, wasSent } from '../model/useTracker';
import { ProGate } from '@/features/billing/ui/ProGate';
import { useVacancies } from '@/features/vacancies/model/useVacancies';
import { CompetitionCard } from '@/features/vacancies/ui/CompetitionCard';
import { mainResume, useResumes } from '@/features/resumes/model/useResumes';
import { skillDemand } from '@/features/resumes/model/smartSearch';
import type { SkillHas } from '@/features/resumes/model/smartSearch';

const FUNNEL: AppStatus[] = ['sent', 'viewed', 'test_task', 'invited', 'interview', 'offer'];
const COLOR: Record<string, string> = {
  sent: 'var(--color-blue-accent-500)',
  viewed: 'var(--color-beryl-accent-500)',
  test_task: 'var(--color-orange-accent-500)',
  invited: 'var(--color-amethyst-accent-500)',
  interview: 'var(--color-pink-accent-500)',
  offer: 'var(--color-green-accent-500)',
  rejected: 'var(--color-red-accent-500)',
};
const SOURCE_COLOR: Record<Source, string> = {
  hh: 'var(--color-ruby-accent-500)',
  habr: 'var(--color-sapphirine-accent-500)',
  site: 'var(--color-nephritis-accent-500)',
  telegram: 'var(--color-blue-accent-500)',
  manual: 'var(--color-gray-accent-500)',
  linkedin: 'var(--color-topaz-accent-500)',
  indeed: 'var(--color-purple-accent-500)',
  superjob: 'var(--color-green-accent-500)',
};
const SOURCES = Object.keys(SOURCE_COLOR) as Source[];
const MIN_FOR_STATS = 10;

const ANSWER: AppStatus[] = ['test_task', 'invited', 'interview', 'offer', 'rejected'];
const SERIES = [
  { key: 'sent', color: 'var(--color-blue-accent-500)' },
  { key: 'answers', color: 'var(--color-amethyst-accent-500)' },
  { key: 'invites', color: 'var(--color-pink-accent-500)' },
] as const;
type Series = (typeof SERIES)[number]['key'];

function compute(apps: Application[]) {
  const reached = (a: Application, s: AppStatus) =>
    a.history.some(
      (h) => FUNNEL.indexOf(h.status) >= FUNNEL.indexOf(s) && FUNNEL.includes(h.status),
    );
  const funnel = FUNNEL.map((s) => ({ s, n: apps.filter((a) => reached(a, s)).length }));
  const bySource = SOURCES.map((s) => ({ s, n: apps.filter((a) => a.source === s).length })).filter(
    (x) => x.n,
  );
  const replied = apps.filter((a) => a.history.some((h) => h.source === 'mail'));
  const waits = replied.flatMap((a) => {
    const first = a.history.find((h) => h.source === 'mail');
    const sentAt = firstSent(a);
    return first && sentAt
      ? [(new Date(first.at).getTime() - new Date(sentAt).getTime()) / 86_400_000]
      : [];
  });
  const avgWait = waits.length > 0 ? waits.reduce((x, y) => x + y, 0) / waits.length : 0;
  const minWait = waits.length > 0 ? Math.min(...waits) : 0;
  const maxWait = waits.length > 0 ? Math.max(...waits) : 0;
  const now = Date.now();
  const at = (iso: string) => new Date(iso).getTime();
  const weeks = Array.from({ length: 6 }, (_, i) => {
    const end = now - i * 7 * 86_400_000;
    const start = end - 7 * 86_400_000;
    const inWeek = (iso: string) => at(iso) > start && at(iso) <= end;
    const first = (a: Application, ss: AppStatus[]) =>
      a.history.find((h) => ss.includes(h.status))?.at;
    const n: Record<Series, number> = {
      sent: apps.filter((a) => {
        const x = firstSent(a);
        return x !== undefined && inWeek(x);
      }).length,
      answers: apps.filter((a) => {
        const x = first(a, ANSWER);
        return x !== undefined && inWeek(x);
      }).length,
      invites: apps.filter((a) => {
        const x = first(a, ['invited', 'interview']);
        return x !== undefined && inWeek(x);
      }).length,
    };
    return { start: new Date(start), n };
  }).toReversed();
  const answeredBy = (src: Source) =>
    apps.filter((a) => a.source === src && a.history.some((h) => ANSWER.includes(h.status))).length;
  return {
    funnel,
    bySource: bySource.map((x) => ({ ...x, answered: answeredBy(x.s) })),
    replied: replied.length,
    avgWait,
    minWait,
    maxWait,
    weeks,
    rejected: apps.filter((a) => a.status === 'rejected').length,
  };
}

export function StatsPage() {
  const { t } = useT('stats');
  const q = useApplications();
  return (
    <div className="stack-24">
      <PageHeader title={t('title')} />
      <QueryView
        q={q}
        isEmpty={(d) => !d.some(wasSent)}
        skeleton={
          <Card>
            <SkeletonRows n={5} avatar={false} />
          </Card>
        }
        empty={
          <Card>
            <Empty
              icon="stats"
              title={t('empty.title')}
              text={t('empty.text')}
              actions={
                <Button size="md" to="/vacancies">
                  {t('empty.action')}
                </Button>
              }
            />
          </Card>
        }
      >
        {(apps) => <Charts apps={apps.filter(wasSent)} />}
      </QueryView>
      <CompetitionCard />
    </div>
  );
}

function Charts({ apps }: { apps: Application[] }) {
  const { t } = useT('stats');
  const f = useFormat();
  const s = useMemo(() => compute(apps), [apps]);
  const total = apps.length;
  const sent = s.weeks.map((w) => w.n.sent);
  const thisWeek = sent.at(-1) ?? 0;
  const delta = thisWeek - (sent.at(-2) ?? 0);
  const days = (n: number) => Math.round(n);
  return (
    <>
      {total < MIN_FOR_STATS && (
        <StatusLine tone="info">{t('few', { need: MIN_FOR_STATS, now: total })}</StatusLine>
      )}
      <div className="cb-kpis">
        <MetricTile
          label={t('kpi.apps')}
          color={COLOR.sent}
          value={f.number(total)}
          badge={
            <Badge variant={delta > 0 ? 'success' : delta < 0 ? 'warning' : 'gray'}>
              {delta > 0 ? '↑' : delta < 0 ? '↓' : '→'} {t('kpi.week', { n: thisWeek })}
            </Badge>
          }
          chart={<SparkBars values={sent} />}
        />
        <MetricTile
          label={t('kpi.replies')}
          color={COLOR.invited}
          value={f.number(Math.round((total ? s.replied / total : 0) * 100))}
          unit="%"
          badge={<Badge variant="gray">{t('kpi.of', { n: s.replied, of: total })}</Badge>}
          chart={
            <div className="row" style={{ gap: 12 }}>
              <Ring value={total ? s.replied / total : 0} size={44} />
              <span data-text-style="body-sm" className="muted">
                {t('kpi.repliesSub', { n: s.replied })}
              </span>
            </div>
          }
        />
        <MetricTile
          label={t('kpi.wait')}
          color={COLOR.test_task}
          value={f.number(days(s.avgWait))}
          unit={t('kpi.daysUnit', { count: days(s.avgWait) })}
          note={
            s.replied > 1
              ? t('kpi.range', { min: days(s.minWait), max: days(s.maxWait) })
              : t('kpi.waitSub')
          }
          chart={
            <RangeBar
              min={s.minWait}
              max={s.maxWait}
              value={s.avgWait}
              scale={Math.max(14, Math.ceil(s.maxWait / 7) * 7)}
            />
          }
        />
        <MetricTile
          label={t('kpi.rejected')}
          color={COLOR.rejected}
          value={f.number(s.rejected)}
          badge={
            <Badge variant="gray">
              {t('kpi.share', { p: f.percent(total ? s.rejected / total : 0) })}
            </Badge>
          }
          chart={<DotGrid total={total} on={s.rejected} />}
        />
      </div>
      <div className="split split-even">
        <FunnelCard funnel={s.funnel} />
        <Card title={t('sources')} gap={16}>
          <div className="cb-donut-row">
            <Donut
              items={s.bySource.map((x) => ({ key: x.s, value: x.n, color: SOURCE_COLOR[x.s] }))}
              center={
                <>
                  <span className="cb-metric-num">{f.number(total)}</span>
                  <span data-text-style="caption" className="muted">
                    {t('donutCaption', { count: total })}
                  </span>
                </>
              }
            />
            <ul className="clean-list cb-legend">
              {s.bySource.map((x) => (
                <li key={x.s}>
                  <span
                    className="cb-dot"
                    style={{ background: SOURCE_COLOR[x.s] }}
                    aria-hidden="true"
                  />
                  <span data-text-style="body" className="truncate">
                    {t(`common:source.${x.s}`)}
                  </span>
                  <span data-text-style="label-lg">{f.percent(x.n / total)}</span>
                  <span data-text-style="body-sm" className="muted cb-legend-sub">
                    {t('sourceReplies', { n: x.answered, of: x.n })}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </Card>
      </div>
      <ProGate feature="gaps" title={t('gaps.title')}>
        <GapMap />
      </ProGate>
      <WeeksCard weeks={s.weeks} />
    </>
  );
}

function FunnelCard({ funnel }: { funnel: Array<{ s: AppStatus; n: number }> }) {
  const { t } = useT('stats');
  const f = useFormat();
  const max = Math.max(1, ...funnel.map((x) => x.n));
  return (
    <Card title={t('funnel')} gap={12}>
      <ul className="clean-list cb-hbars cb-funnel">
        {funnel.map(({ s: st, n }, i) => {
          const prev = i ? funnel[i - 1].n : 0;
          return (
            <li key={st}>
              <span data-text-style="body-sm">{t(`common:stage.${st}`)}</span>
              <Bar value={n} max={max} color={COLOR[st]} size="lg" />
              <span data-text-style="label">{f.number(n)}</span>
              <span data-text-style="caption" className="muted">
                {i && prev ? f.percent(n / prev) : ''}
              </span>
            </li>
          );
        })}
      </ul>
      <p data-text-style="body-sm" className="muted">
        {t('funnelNote')}
      </p>
    </Card>
  );
}

function WeeksCard({ weeks }: { weeks: Array<{ start: Date; n: Record<Series, number> }> }) {
  const { t } = useT('stats');
  const f = useFormat();
  const [key, setKey] = useState<Series>('sent');
  const color = SERIES.find((x) => x.key === key)?.color;
  const metricStyle: CSSProperties & Record<'--metric', string | undefined> = {
    '--metric': color,
  };
  const vals = weeks.map((w) => w.n[key]);
  const max = Math.max(1, ...vals);
  const avg = vals.reduce((a, b) => a + b, 0) / Math.max(1, vals.length);
  return (
    <Card
      title={t('weeks')}
      gap={16}
      aside={
        <Segmented<Series>
          label={t('weeks')}
          value={key}
          onChange={(next) => setKey(next)}
          items={SERIES.map((x) => ({ value: x.key, label: t(`series.${x.key}`) }))}
        />
      }
    >
      <div>
        <div data-text-style="body-sm" className="muted">
          {t('avgLabel')}
        </div>
        <div className="cb-metric-value">
          <span className="cb-metric-num">{f.number(Math.round(avg * 10) / 10)}</span>
          <span data-text-style="label-lg" className="muted">
            {t('perWeek')}
          </span>
        </div>
      </div>
      <div className="cb-weeks" style={metricStyle} aria-hidden="true">
        <div className="cb-weeks-plot">
          <span className="cb-weeks-avg" style={{ bottom: `calc((100% - 22px) * ${avg / max})` }} />
          {weeks.map((w, i) => (
            <span
              key={w.start.toISOString()}
              className="cb-weeks-col"
              data-last={i === weeks.length - 1 || undefined}
            >
              <span data-text-style="caption" className="cb-weeks-n">
                {w.n[key]}
              </span>
              <span
                className="cb-weeks-bar"
                style={{ height: `max(4px, calc((100% - 22px) * ${w.n[key] / max}))` }}
              />
            </span>
          ))}
        </div>
        <div className="cb-weeks-axis">
          {weeks.map((w) => (
            <span key={w.start.toISOString()} data-text-style="caption" className="muted">
              {f.dayShort(w.start)}
            </span>
          ))}
        </div>
      </div>
      <Table className="sr-only">
        <TableHead>
          <TableRow>
            <TableHeading scope="col">{t('weekOf')}</TableHeading>
            {SERIES.map((x) => (
              <TableHeading key={x.key} scope="col">
                {t(`series.${x.key}`)}
              </TableHeading>
            ))}
          </TableRow>
        </TableHead>
        <TableBody>
          {weeks.toReversed().map((w) => (
            <TableRow key={w.start.toISOString()}>
              <TableHeading scope="row">{f.dayShort(w.start)}</TableHeading>
              {SERIES.map((x) => (
                <TableData key={x.key}>{f.number(w.n[x.key])}</TableData>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Card>
  );
}

const HAS_TONE: Record<SkillHas, 'success' | 'info' | 'warning'> = {
  skills: 'success',
  fact: 'info',
  none: 'warning',
};

function GapMap() {
  const { t } = useT('stats');
  const f = useFormat();
  const vacancies = (useVacancies().data ?? []).filter((v) => !v.hidden);
  const r = mainResume(useResumes().data);
  const demand = useMemo(() => (r ? skillDemand(vacancies, r).slice(0, 8) : []), [vacancies, r]);
  if (!r || vacancies.length < 3) {
    return (
      <Card title={t('gaps.title')}>
        <p data-text-style="body" className="muted">
          {t('gaps.few', { n: vacancies.length })}
        </p>
      </Card>
    );
  }
  const missing = demand.filter((d) => d.has === 'none');
  return (
    <Card
      title={t('gaps.title')}
      gap={12}
      aside={
        <span data-text-style="body-sm" className="muted">
          {t('gaps.of', { count: vacancies.length })}
        </span>
      }
    >
      <ul className="clean-list cb-hbars cb-gaps">
        {demand.map((d) => (
          <li key={d.skill}>
            <span data-text-style="body-sm" className="truncate">
              {d.skill}
            </span>
            <Bar
              value={d.n}
              max={vacancies.length}
              color="var(--color-blue-accent-500)"
              size="lg"
            />
            <span data-text-style="label">{f.percent(d.n / vacancies.length)}</span>
            <Badge variant={HAS_TONE[d.has]}>{t(`gaps.has.${d.has}`)}</Badge>
          </li>
        ))}
      </ul>
      <p data-text-style="body-sm" className="muted">
        {missing.length > 0
          ? t('gaps.note', { list: f.list(missing.map((d) => d.skill)) })
          : t('gaps.noneMissing')}
      </p>
    </Card>
  );
}
