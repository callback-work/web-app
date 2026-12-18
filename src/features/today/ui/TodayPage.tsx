import { useState } from 'react';
import { useDueTargets } from '@/features/targets/model/targets';
import { PopoverClose } from '@/shared/ui/vega';
import { useNavigate, useSearch } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import type { TFunction } from 'i18next';
import {
  Avatar,
  Badge,
  Bar,
  Button,
  Card,
  CloseButton,
  DotsMenu,
  Empty,
  ErrorLine,
  ListRow,
  PageHeader,
  PopoverPanel,
  Separator,
  Skeleton,
  StageBadge,
  StatusLine,
  toast,
} from '@/shared/ui';
import { useT } from '@/shared/i18n';
import { useFormat } from '@/shared/lib/intl';
import type { Format } from '@/shared/lib/intl';
import { useDemo } from '@/shared/lib/demo';
import { db } from '@/shared/api/db';
import { query } from '@/shared/api/client';
import { silenceDays, useApplications } from '@/features/tracker/model/useTracker';
import {
  ChooseTimeDialog,
  SilenceDialog,
  TestSubmitDialog,
} from '@/features/events/ui/EventDialogs';
import { InterviewBanner } from '@/features/events/ui/InterviewBanner';
import { remindDue, useFinished, useReopenSearch } from '@/features/events/model/finish';
import { freshPicks, useVacancies } from '@/features/vacancies/model/useVacancies';
import { profileFit } from '@/features/vacancies/model/rank';
import { FREE_LIMIT, useAdaptation, usedThisMonth } from '@/features/adaptation/model/store';
import { useProfile } from '@/features/profile/model/store';
import { useNotifyPrefs } from '@/features/notifications/model/prefs';
import { useIsPro } from '@/features/billing/model/plan';
import { useNavigator } from '../model/useNavigator';
import { recordAdvice } from '../model/weights';
import { isOver, useExperiment } from '../model/experiment';
import {
  usePace,
  buildTasks,
  hideTask,
  setPause,
  todayHidden,
  unhideTask,
  useTodayState,
  weekStats,
  WEEK_PLAN,
} from '../model/useToday';
import type { AppTask, Task } from '../model/useToday';
import { PauseDialog } from './PauseDialog';
import { ExtensionTip } from '@/features/onboarding/ui/ExtensionTip';
import { HistoryNotice, ReviewNotice } from '@/features/mail/ui/History';
import { useMail } from '@/features/mail/model/store';
import type { Application, Resume } from '@/shared/model/types';
import type { Profile } from '@/features/profile/model/store';
import type { Advice } from '../model/navigator';

export function TodayPage() {
  const { t } = useT('today');
  const f = useFormat();
  const search = useSearch({ strict: false }) as { pause?: boolean };
  const navigate = useNavigate();
  const apps = useApplications();
  const resumes = useQuery({
    queryKey: ['resumes'],
    queryFn: async () => query(() => db.resumes, { empty: () => [] }),
  });
  const hidden = useTodayState(todayHidden);
  const pausedUntil = useTodayState((s) => s.pausedUntil);
  const paused = pausedUntil ? new Date(pausedUntil) > new Date() : false;
  const screen = useDemo((s) => s.screen);
  const [letter, setLetter] = useState<AppTask | null>(null);
  const picks = usePicks(resumes.data?.find((r) => r.main) ?? resumes.data?.[0]);
  const vacancies = useVacancies().data ?? [];
  const pace = usePace();
  const setPauseOpen = (v: boolean) => {
    void navigate({
      to: '/today',
      search: { pause: v || undefined },
      replace: true,
      resetScroll: false,
    });
  };

  const data = apps.data ?? [];
  const finished = useFinished();
  const dueTargets = useDueTargets();
  const isNew =
    apps.isSuccess && resumes.isSuccess && data.length === 0 && (resumes.data?.length ?? 0) === 0;
  const silence = useNotifyPrefs((p) => p.silenceDays);
  const tasks = buildTasks(data, hidden, paused, {
    picks,
    silenceDays: silence,
    advice: useNavigator(data, vacancies, pace),
  });
  const experiment = useExperiment();
  const interview = data
    .filter(
      (a) =>
        !a.archived &&
        a.interview &&
        (a.next?.kind === 'choose_time' ||
          (a.interview.at && new Date(a.interview.at) > new Date())),
    )
    .toSorted(
      (a, b) =>
        (a.next?.kind === 'choose_time' ? -1 : 0) - (b.next?.kind === 'choose_time' ? -1 : 0) ||
        (a.interview?.at ?? '').localeCompare(b.interview?.at ?? ''),
    )[0];
  const recentReject = data.find((a) => {
    const last = a.history.at(-1);
    return (
      a.status === 'rejected' &&
      last !== undefined &&
      Date.now() - new Date(last.at).getTime() < 2 * 86_400_000
    );
  });

  return (
    <div className="stack-24">
      <PageHeader
        title={t('title')}
        sub={f.cap(f.dayLong(new Date()))}
        actions={
          finished ? undefined : (
            <>
              <Button size="md" kind="ghost" icon="chart" to="/week">
                {t('week')}
              </Button>
              {paused ? (
                <Button
                  size="md"
                  kind="ghost"
                  icon="play"
                  onClick={() => {
                    setPause(undefined);
                    toast(t('resumed'));
                  }}
                >
                  {t('continue')}
                </Button>
              ) : (
                <Button size="md" kind="ghost" icon="pause" onClick={() => setPauseOpen(true)}>
                  {t('pause')}
                </Button>
              )}
            </>
          )
        }
      />

      {apps.isPending && (
        <StatusLine tone="info" icon="refresh">
          {t('checking')}
        </StatusLine>
      )}
      {apps.isError && <ErrorLine onRetry={async () => apps.refetch()} />}
      {screen === 'offline' && <StatusLine tone="info">{t('modelDown')}</StatusLine>}
      <HistoryNotice />
      <ReviewNotice />
      {paused && (
        <StatusLine
          tone="neutral"
          icon="pause"
          action={{
            label: t('resume'),
            onClick: () => {
              setPause(undefined);
              toast(t('resumed'));
            },
          }}
        >
          {t('paused', { date: f.day(pausedUntil ?? '') })}
        </StatusLine>
      )}
      {recentReject && !paused && !finished && (
        <StatusLine
          tone="neutral"
          icon="info"
          action={{ label: t('events:reject.fresh'), to: '/vacancies' }}
        >
          {t('events:reject.todayLine', { company: recentReject.company })}
        </StatusLine>
      )}

      {dueTargets.length > 0 && !paused && !finished && (
        <StatusLine
          tone="info"
          icon="star"
          action={{
            label: t('targets:today.open'),
            to: dueTargets.length === 1 ? `/targets/${dueTargets[0].id}` : '/targets',
          }}
        >
          {t('targets:today.line', {
            count: dueTargets.length,
            list: f.list(dueTargets.map((x) => x.company)),
          })}
        </StatusLine>
      )}
      {experiment && isOver(experiment) && !finished && (
        <StatusLine tone="info" icon="flask" action={{ label: t('experiment.see'), to: '/week' }}>
          {t('experiment.over')}
        </StatusLine>
      )}
      <ExtensionTip />
      {finished ? (
        <FinishedCard />
      ) : isNew ? (
        <StartCards />
      ) : (
        <>
          {interview && <InterviewBanner app={interview} />}
          {apps.isPending ? (
            <TasksSkeleton />
          ) : (
            apps.isSuccess &&
            (tasks.length > 0 ? (
              <TasksCard tasks={tasks} onLetter={(task) => setLetter(task)} />
            ) : (
              <DoneCard />
            ))
          )}
          <div className="split">
            <HappenedCard apps={data} loading={apps.isPending} />
            <WeekCard apps={data} loading={apps.isPending} />
          </div>
        </>
      )}
      <PauseDialog open={Boolean(search.pause)} onClose={() => setPauseOpen(false)} />
      {letter?.kind === 'remind' && (
        <SilenceDialog app={letter.app} open onClose={() => setLetter(null)} />
      )}
      {letter?.kind === 'choose_time' && (
        <ChooseTimeDialog app={letter.app} open onClose={() => setLetter(null)} />
      )}
      {letter?.kind === 'test' && (
        <TestSubmitDialog app={letter.app} open onClose={() => setLetter(null)} />
      )}
    </div>
  );
}

function usePicks(resume: Resume | undefined) {
  const vacancies = useVacancies().data ?? [];
  const profile = useProfile((p) => p);
  const pro = useIsPro();
  const left = FREE_LIMIT - useAdaptation(usedThisMonth);
  const sessions = useAdaptation((s) => s.sessions);
  const can = Boolean(resume) && (pro || left > 0);
  const picks = can ? freshPicks(vacancies, profile) : [];
  return picks.map((vacancy) => ({
    vacancy,
    score: vacancy.score,
    ready: Boolean(sessions[vacancy.id]?.generatedAt),
  }));
}

const ADVICE_TO: Record<Advice['kind'], { to: string; search?: Record<string, unknown> }> = {
  few: { to: '/vacancies' },
  lowFit: { to: '/vacancies' },
  stall: { to: '/vacancies' },
  unseen: { to: '/week' },
  noInvite: { to: '/week' },
  afterInterview: { to: '/week' },
  gap: { to: '/week' },
  late: { to: '/settings/notifications' },
  overload: { to: '/today', search: { pause: true } },
};

function adviceVars(a: Advice, t: TFunction) {
  switch (a.kind) {
    case 'few': {
      return { sent: a.sent, plan: a.plan };
    }
    case 'late':
    case 'stall': {
      return { days: t('common:days', { count: a.days }) };
    }
    case 'lowFit': {
      return { low: a.low, of: a.of };
    }
    case 'overload': {
      return { n: t('today:advice.interviews', { count: a.interviews }) };
    }
    case 'unseen':
    case 'noInvite':
    case 'afterInterview':
    case 'gap': {
      break;
    }
  }
  return { n: a.n, of: a.of, skill: a.skill ?? '' };
}

function taskSub(task: Task, t: TFunction, f: Format) {
  if (task.kind === 'apply') {
    return t(task.ready ? 'today:task.apply.sub' : 'today:task.apply.subNew', {
      score: task.score,
    });
  }
  if (task.kind === 'advice') {
    return t(`today:advice.${task.advice.kind}.sub`, adviceVars(task.advice, t));
  }
  const a = task.app;
  switch (task.kind) {
    case 'choose_time': {
      return t('today:task.choose_time.sub', {
        options: f.list((a.interview?.options ?? []).map((o) => f.day(o))),
        contact: a.interview?.contact ?? a.contact ?? '',
      });
    }
    case 'test': {
      const due = a.testTask?.due ?? a.next?.due ?? '';
      return t('today:task.test.sub', {
        days: t('common:days', { count: f.daysBetween(new Date(), due) }),
        date: f.day(due),
      });
    }
    case 'remind': {
      return t('today:task.remind.sub', { days: t('common:days', { count: silenceDays(a) }) });
    }
    case 'prepare': {
      return t('today:task.prepare.sub', { date: f.dayTime(a.interview?.at ?? '') });
    }
    case 'confirm_reject':
    case 'offer': {
      break;
    }
  }
  return t(`today:task.${task.kind}.sub`);
}

function whyText(task: Task, t: TFunction, f: Format, profile: Profile) {
  if (task.kind === 'apply') {
    const { reasons } = profileFit(task.vacancy, profile);
    const good = reasons
      .filter((r) => ['role', 'city', 'remote', 'salary'].includes(r))
      .map((r) => t(`today:fit.${r}`, { city: task.vacancy.city }));
    return t(task.ready ? 'today:whyText.apply' : 'today:whyText.applyNew', {
      date: f.relDays(task.vacancy.postedAt),
      score: task.vacancy.score,
      fit: good.length > 0 ? f.list(good) : t('today:fit.none'),
    });
  }
  if (task.kind === 'advice') {
    return t(`today:advice.${task.advice.kind}.why`, adviceVars(task.advice, t));
  }
  const a = task.app;
  const last = a.history.at(-1);
  return t(`today:whyText.${task.kind}`, {
    date:
      task.kind === 'test'
        ? f.day(a.testTask?.due ?? '')
        : task.kind === 'prepare'
          ? f.dayTime(a.interview?.at ?? '')
          : f.dayTime(last?.at ?? ''),
    days: t('common:days', { count: silenceDays(a) }),
  });
}

const LETTER: Array<Task['kind']> = ['remind', 'choose_time', 'test'];

function TasksCard({ tasks, onLetter }: { tasks: Task[]; onLetter: (task: AppTask) => void }) {
  const { t } = useT('today');
  const f = useFormat();
  const hide = (task: Task, msg: string) => {
    if (task.kind === 'advice') {
      recordAdvice(task.advice.kind, 'skip');
    }
    hideTask(task.id);
    toast(msg, { action: { label: t('common:undo'), onClick: () => unhideTask(task.id) } });
  };
  return (
    <Card
      title={t('tasks')}
      gap={4}
      aside={
        <span data-text-style="body-sm" className="muted">
          {t('tasksCount', { n: tasks.length, total: tasks.length })}
        </span>
      }
    >
      <ol className="clean-list">
        {tasks.map((task, i) => {
          const title =
            task.kind === 'apply'
              ? t('task.apply.title', { title: task.vacancy.title })
              : task.kind === 'advice'
                ? t(`advice.${task.advice.kind}.title`)
                : t(`task.${task.kind}.title`);
          const action =
            task.kind === 'advice'
              ? t(`advice.${task.advice.kind}.action`)
              : task.kind === 'apply' && !task.ready
                ? t('task.apply.actionNew')
                : t(`task.${task.kind}.action`);
          const company =
            task.kind === 'apply'
              ? task.vacancy.company
              : task.kind === 'advice'
                ? t('advice.from')
                : task.app.company;
          return (
            <li key={task.id} className="cb-task" data-last={i === tasks.length - 1 || undefined}>
              <span data-text-style="label" className="cb-task-n" aria-hidden="true">
                {i + 1}
              </span>
              <div className="cb-task-main">
                <div className="row-wrap">
                  <span data-text-style="label-lg">{title}</span>
                  {task.kind === 'apply' ? (
                    <Badge variant="info">{t('vacancies:tags.fresh')}</Badge>
                  ) : task.kind === 'advice' ? (
                    <Badge variant="neutral">{t('advice.badge')}</Badge>
                  ) : (
                    <StageBadge status={task.app.status} review={task.app.needsReview} />
                  )}
                </div>
                <div data-text-style="body-sm" className="muted">
                  {company} · {taskSub(task, t, f)}
                </div>
              </div>
              <div className="cb-task-actions">
                <PopoverPanel
                  label={t('whyTitle')}
                  trigger={<Button kind="transparent">{t('why')}</Button>}
                >
                  <WhyContent task={task} onHide={(m) => hide(task, m)} />
                </PopoverPanel>
                {task.kind === 'apply' ? (
                  <Button
                    kind="ghost"
                    to={
                      task.ready ? `/adapt/${task.vacancy.id}/package` : `/adapt/${task.vacancy.id}`
                    }
                  >
                    {action}
                  </Button>
                ) : task.kind === 'advice' ? (
                  <Button
                    kind="ghost"
                    {...ADVICE_TO[task.advice.kind]}
                    onClick={() => recordAdvice(task.advice.kind, 'done')}
                  >
                    {action}
                  </Button>
                ) : LETTER.includes(task.kind) ? (
                  <Button kind="ghost" onClick={() => onLetter(task)}>
                    {action}
                  </Button>
                ) : (
                  <Button
                    kind="ghost"
                    to={
                      task.kind === 'prepare' ? `/prep/${task.app.id}` : `/tracker/${task.app.id}`
                    }
                  >
                    {action}
                  </Button>
                )}
                <DotsMenu
                  label={t('moreFor', { title })}
                  items={[
                    { label: t('snooze'), onSelect: () => hide(task, t('snoozed')) },
                    { label: t('dismiss'), onSelect: () => hide(task, t('dismissed')) },
                  ]}
                />
              </div>
            </li>
          );
        })}
      </ol>
    </Card>
  );
}

function WhyContent({ task, onHide }: { task: Task; onHide: (msg: string) => void }) {
  const { t } = useT('today');
  const f = useFormat();
  const profile = useProfile((p) => p);
  return (
    <>
      <div className="row">
        <span data-text-style="label-lg" style={{ flex: 1 }}>
          {t('whyTitle')}
        </span>
        <PopoverClose asChild>
          <CloseButton />
        </PopoverClose>
      </div>
      <p data-text-style="body">{whyText(task, t, f, profile)}</p>
      <Separator />
      <span data-text-style="label">{t('notFit')}</span>
      <div className="row-wrap">
        <Button kind="ghost" onClick={() => onHide(t('dismissed'))}>
          {t('dismiss')}
        </Button>
        <Button kind="ghost" onClick={() => onHide(t('snoozed'))}>
          {t('noTime')}
        </Button>
        <Button kind="ghost" onClick={() => onHide(t('dismissed'))}>
          {t('already')}
        </Button>
      </div>
    </>
  );
}

function TasksSkeleton() {
  const { t } = useT('today');
  return (
    <Card title={t('tasks')} gap={4}>
      {[0, 1, 2].map((i) => (
        <div key={i} className="cb-task" aria-hidden="true">
          <Skeleton w={28} h={28} r={14} />
          <span style={{ flex: 1 }}>
            <Skeleton w="55%" h={14} />
            <Skeleton w="35%" h={10} r={5} mt={8} />
          </span>
          <Skeleton w={140} h={32} r={16} />
        </div>
      ))}
    </Card>
  );
}

function DoneCard() {
  const { t } = useT('today');
  const hidden = useTodayState(todayHidden);
  return (
    <>
      {hidden.length > 0 && (
        <StatusLine
          tone="success"
          icon="check"
          action={{
            label: t('common:undo'),
            onClick: () => {
              for (const id of hidden) {
                unhideTask(id);
              }
            },
          }}
        >
          {t('done.line')}
        </StatusLine>
      )}
      <Card>
        <Empty
          icon="check"
          title={t('done.title')}
          text={t('done.text')}
          actions={
            <Button size="md" kind="ghost" to="/vacancies">
              {t('done.action')}
            </Button>
          }
        />
      </Card>
    </>
  );
}

function FinishedCard() {
  const { t } = useT('today');
  const f = useFormat();
  const done = useFinished();
  const reopen = useReopenSearch();
  if (!done) {
    return null;
  }
  return (
    <>
      {remindDue(done) && (
        <StatusLine tone="info" icon="doc" action={{ label: t('finished.update'), to: '/resumes' }}>
          {t('finished.remind')}
        </StatusLine>
      )}
      <Card>
        <Empty
          icon="check"
          title={t('finished.title', { company: done.company ?? '' })}
          text={t('finished.text', { date: f.day(done.at) })}
          actions={
            <>
              <Button size="md" kind="ghost" to="/finish" search={{ company: done.company }}>
                {t('finished.results')}
              </Button>
              <Button
                size="md"
                kind="ghost"
                loading={reopen.isPending}
                onClick={() => reopen.mutate({ restore: false })}
              >
                {t('finished.again')}
              </Button>
            </>
          }
        />
      </Card>
    </>
  );
}

function StartCards() {
  const { t } = useT('today');
  const mail = useMail((s) => s.status !== 'none');
  const vacancies = useVacancies().data?.length ?? 0;
  const done = { mail, resume: db.resumes.length > 0, vacancy: vacancies > 0 };
  const items = (
    [
      { k: 'mail', to: '/mail/connect', search: undefined },
      { k: 'resume', to: '/resumes', search: { add: true } },
      { k: 'vacancy', to: '/vacancies', search: { add: true } },
    ] as const
  ).filter((it) => !done[it.k]);
  if (items.length === 0) {
    return null;
  }
  return (
    <section aria-labelledby="start-t" className="stack">
      <div>
        <h2 id="start-t" data-text-style="title-lg">
          {t('start.title')}
        </h2>
        <p data-text-style="body" className="muted">
          {t('start.text')}
        </p>
      </div>
      <div className="split-3">
        {items.map((it, i) => (
          <Card key={it.k} title={t(`start.${it.k}.title`)} tint="white" gap={12}>
            <p data-text-style="body" className="muted">
              {t(`start.${it.k}.text`)}
            </p>
            <div className="row">
              <Button
                size="md"
                kind={i === 0 ? 'primary' : 'ghost'}
                to={it.to}
                search={it.search as Record<string, unknown> | undefined}
              >
                {t(`start.${it.k}.action`)}
              </Button>
            </div>
          </Card>
        ))}
      </div>
    </section>
  );
}

function HappenedCard({ apps, loading }: { apps: Application[]; loading: boolean }) {
  const { t } = useT('today');
  const f = useFormat();
  const watching = useMail((s) => s.status !== 'none' && s.history === 'done');
  const since = Date.now() - 4 * 86_400_000;
  const rows = apps
    .flatMap((a) =>
      a.history
        .filter((h) => h.source === 'mail' && new Date(h.at).getTime() > since)
        .map((h) => ({ a, h })),
    )
    .toSorted((x, y) => y.h.at.localeCompare(x.h.at))
    .slice(0, 4);
  return (
    <Card title={t('happened')} gap={8}>
      {loading ? (
        <div className="stack-12">
          <Skeleton h={40} r={12} />
          <Skeleton h={40} r={12} />
        </div>
      ) : rows.length === 0 ? (
        <p data-text-style="body" className="muted">
          {t(watching ? 'happenedEmptyMail' : 'happenedEmpty')}
        </p>
      ) : (
        <div>
          {rows.map(({ a, h }, i) => (
            <ListRow
              key={`${a.id}${h.at}`}
              to={`/tracker/${a.id}`}
              left={<Avatar name={a.company} />}
              title={a.company}
              sub={`${t(`common:stage.${a.needsReview && h === a.history.at(-1) ? 'review' : h.status}`)}, ${f.relDays(h.at)} ${f.time(h.at)}`}
              right={
                <StageBadge status={h.status} review={a.needsReview && h === a.history.at(-1)} />
              }
              last={i === rows.length - 1}
            />
          ))}
        </div>
      )}
    </Card>
  );
}

function WeekCard({ apps, loading }: { apps: Application[]; loading: boolean }) {
  const { t } = useT('today');
  const f = useFormat();
  const pace = usePace();
  const plan = WEEK_PLAN[pace];
  const s = weekStats(apps);
  return (
    <Card
      title={t('thisWeek')}
      gap={16}
      aside={
        <Button kind="transparent" to="/week">
          {t('week')}
        </Button>
      }
    >
      {loading ? (
        <Skeleton h={80} r={12} />
      ) : (
        <>
          <div className="row" style={{ alignItems: 'baseline' }}>
            <span data-text-style="heading-lg">{f.number(s.sent)}</span>
            <span data-text-style="body" className="muted">
              {t('planOf', { plan })}
            </span>
          </div>
          <Bar
            value={(s.sent / plan) * 100}
            color="var(--color-blue-accent-500)"
            label={t('planOf', { plan })}
          />
          <div className="row" style={{ gap: 24 }}>
            <div>
              <div data-text-style="title-lg">{s.replies}</div>
              <div data-text-style="body-sm" className="muted">
                {t('replies')}
              </div>
            </div>
            <div>
              <div data-text-style="title-lg">{s.invites}</div>
              <div data-text-style="body-sm" className="muted">
                {t('invites')}
              </div>
            </div>
            <div>
              <div data-text-style="title-lg">{s.rejects}</div>
              <div data-text-style="body-sm" className="muted">
                {t('rejects')}
              </div>
            </div>
          </div>
        </>
      )}
    </Card>
  );
}
