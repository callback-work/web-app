import { Bar, Button, Card, Empty, PageHeader, Segmented, StageBadge, toast } from '@/shared/ui';
import { useT } from '@/shared/i18n';
import { useFormat } from '@/shared/lib/intl';
import { useApplications } from '@/features/tracker/model/useTracker';
import { ProCard } from '@/features/billing/ui/ProGate';
import { useIsPro } from '@/features/billing/model/plan';
import { useProfile } from '@/features/profile/model/store';
import {
  acceptPlan,
  planAccepted,
  setPace,
  usePace,
  useTodayState,
  weekPlan,
  weekStats,
  WEEK_PLAN,
} from '../model/useToday';
import type { PlanDay } from '../model/useToday';
import type { Pace } from '@/features/profile/model/store';
import { useVacancies } from '@/features/vacancies/model/useVacancies';
import { DiagnosisCard, ExperimentCard, TuningNote } from './NavigatorCards';

export function WeekPage() {
  const { t } = useT('today');
  const f = useFormat();
  const pro = useIsPro();
  const apps = (useApplications().data ?? []).filter((a) => a.status !== 'saved');
  const vacancies = useVacancies().data ?? [];
  const pace = usePace();
  const until = useProfile((p) => p.until);
  const s = weekStats(apps);
  const plan = WEEK_PLAN[pace];
  const end = new Date();
  const days = weekPlan(apps, pace, s.start);
  const accepted = useTodayState((st) => planAccepted(st, days[0].date));
  const header = (
    <PageHeader
      title={t('weekPage.title')}
      back="/today"
      sub={t('weekPage.sub', { from: f.day(s.start), to: f.day(end) })}
      actions={
        pro && s.sent ? (
          <Button
            size="md"
            icon={accepted ? 'check' : undefined}
            disabled={accepted}
            onClick={() => {
              acceptPlan(days[0].date);
              toast(t('weekPage.accepted'), { tone: 'success' });
            }}
          >
            {accepted ? t('weekPage.acceptedBtn') : t('weekPage.accept')}
          </Button>
        ) : undefined
      }
    />
  );
  const interviews = days.filter((d) => d.kind === 'interview').length;
  const conclusion = [
    t(s.sent >= plan ? 'weekPage.concl.onPlan' : 'weekPage.concl.belowPlan', {
      sent: s.sent,
      plan,
    }),
    s.replies ? t('weekPage.concl.replies', { n: s.replies }) : t('weekPage.concl.noReplies'),
    interviews ? t('weekPage.concl.interviews', { n: interviews }) : '',
    until
      ? t('weekPage.concl.until', {
          date: f.day(until),
          weeks: t('weekPage.weeks', {
            count: Math.max(0, Math.ceil(f.daysBetween(new Date(), until) / 7)),
          }),
        })
      : '',
  ]
    .filter(Boolean)
    .join(' ');
  const item = (d: PlanDay) =>
    d.kind === 'apply'
      ? t('weekPage.do.apply', { count: d.count })
      : d.kind === 'interview' || d.kind === 'prep'
        ? t(`weekPage.do.${d.kind}`, { company: d.company })
        : t(`weekPage.do.${d.kind}`);
  if (!pro) {
    return (
      <div className="stack-24">
        {header}
        <ProCard feature="week" />
      </div>
    );
  }
  if (!s.sent) {
    return (
      <div className="stack-24">
        {header}
        <Card>
          <Empty
            icon="calendar"
            title={t('weekPage.empty.title')}
            text={t('weekPage.empty.text')}
            actions={
              <>
                <Button size="md" to="/vacancies">
                  {t('weekPage.empty.pick')}
                </Button>
                <Button size="md" kind="ghost" to="/today" search={{ pause: true }}>
                  {t('weekPage.empty.pause')}
                </Button>
              </>
            }
          />
        </Card>
      </div>
    );
  }
  return (
    <div className="stack-24">
      {header}
      <div className="split-3">
        <Card title={t('weekPage.apps')} gap={10}>
          <div data-text-style="heading-lg">{s.sent}</div>
          <div data-text-style="body-sm" className="muted">
            {t('weekPage.planWas', { plan })}
          </div>
          <Bar value={(s.sent / plan) * 100} color="var(--color-blue-accent-500)" />
        </Card>
        <Card title={t('weekPage.answers')} gap={10}>
          <div data-text-style="heading-lg">{s.replies}</div>
          <div data-text-style="body-sm" className="muted">
            {t('weekPage.answersSub', { inv: s.invites, views: s.views })}
          </div>
          <Bar
            value={s.sent ? (s.replies / s.sent) * 100 : 0}
            color="var(--color-green-accent-500)"
          />
        </Card>
        <Card title={t('weekPage.rejects')} gap={10}>
          <div data-text-style="heading-lg">{s.rejects}</div>
          <div data-text-style="body-sm" className="muted">
            {t('weekPage.perWeek')}
          </div>
          <Bar
            value={s.sent ? (s.rejects / s.sent) * 100 : 0}
            color="var(--color-red-accent-500)"
          />
        </Card>
      </div>
      <div className="split">
        <Card title={t('weekPage.conclusion')} gap={12}>
          <p data-text-style="body">{conclusion}</p>
          {apps.length < 20 && (
            <p data-text-style="body-sm" className="muted">
              {t('weekPage.few', { n: apps.length })}
            </p>
          )}
        </Card>
        <Card title={t('weekPage.plan')} gap={12}>
          <div className="row-wrap">
            <span data-text-style="label" style={{ flex: 1 }}>
              {t('weekPage.pace')}
            </span>
            <Segmented<Pace>
              stretch
              label={t('weekPage.pace')}
              value={pace}
              onChange={(v) => setPace(v)}
              items={(['calm', 'normal', 'hard'] as const).map((v) => ({
                value: v,
                label: t(`profile:paces.${v}`, { n: WEEK_PLAN[v] }),
              }))}
            />
          </div>
          <p data-text-style="body-sm" className="muted">
            {t('weekPage.paceNote')}
          </p>
          <ul className="clean-list">
            {days.map((d) => (
              <li key={d.date.toISOString()} className="cb-plan-row">
                <span data-text-style="body-sm" className="muted">
                  {f.cap(f.weekday(d.date))}
                </span>
                <span data-text-style="body">{item(d)}</span>
                {d.kind === 'interview' && <StageBadge status="interview" />}
              </li>
            ))}
          </ul>
        </Card>
      </div>
      <TuningNote />
      <ExperimentCard apps={apps} vacancies={vacancies} />
      <DiagnosisCard apps={apps} vacancies={vacancies} />
    </div>
  );
}
