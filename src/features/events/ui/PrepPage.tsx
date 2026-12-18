import { useState } from 'react';
import { useNavigate, useParams, useSearch } from '@tanstack/react-router';
import {
  Badge,
  Button,
  Card,
  Empty,
  InfoRow,
  PageHeader,
  ProgressSteps,
  SkeletonRows,
  StatusLine,
  TabList,
  TabPanel,
  Tabs,
  toast,
} from '@/shared/ui';
import { useT } from '@/shared/i18n';
import { useFormat } from '@/shared/lib/intl';
import type { Application, Vacancy } from '@/shared/model/types';
import { useApplication } from '@/features/tracker/model/useTracker';
import { useVacancies } from '@/features/vacancies/model/useVacancies';
import { useAdaptation } from '@/features/adaptation/model/store';
import { mainResume, useResumes } from '@/features/resumes/model/useResumes';
import { useProfile } from '@/features/profile/model/store';
import { ProGate } from '@/features/billing/ui/ProGate';
import { useIsPro } from '@/features/billing/model/plan';
import { factsFor } from '@/features/memory/model/facts';
import { useFacts } from '@/features/memory/model/useFacts';
import { CALL_TOPICS, interviewQuestions } from '../model/prep';
import type { QuestionWhy } from '../model/prep';
import { draftOf, lines, saveDebrief, useDebriefs } from '../model/debrief';
import { DebriefFields } from './DebriefFields';
import type { DebriefDraft } from '../model/debrief';
import { useDebounced } from '@/shared/lib/debounce';

type PrepTab = 'call' | 'interview' | 'after';
const WHY_ICON: Record<QuestionWhy, 'flag' | 'doc' | 'refresh'> = {
  req: 'flag',
  resume: 'doc',
  past: 'refresh',
};
const HOW_TONE = { good: 'success', unsure: 'neutral', bad: 'warning' } as const;

function defaultTab(a: Application | undefined): PrepTab {
  if (!a) {
    return 'interview';
  }
  const past = a.interview?.at && new Date(a.interview.at).getTime() < Date.now();
  if (past || a.status === 'offer' || a.status === 'rejected') {
    return 'after';
  }
  if (a.status === 'invited' && !a.interview?.at) {
    return 'call';
  }
  return 'interview';
}

export function PrepPage() {
  const { id } = useParams({ strict: false }) as { id: string };
  const search = useSearch({ strict: false }) as { tab?: PrepTab };
  const navigate = useNavigate();
  const { t } = useT('events');
  const f = useFormat();
  const app = useApplication(id);
  const vacancies = useVacancies();
  const a = app.data;
  const v = a?.vacancyId ? vacancies.data?.find((x) => x.id === a.vacancyId) : undefined;
  const pro = useIsPro();
  const tab = search.tab ?? defaultTab(a);
  const [step, setStep] = useState(1);
  const steps = t('prep.planSteps', { returnObjects: true }) as string[];

  if (app.isError) {
    return (
      <Empty
        icon="search"
        title={t('tracker:card.notFound.title')}
        text={t('tracker:card.notFound.text')}
        actions={
          <Button size="md" to="/tracker">
            {t('tracker:card.notFound.back')}
          </Button>
        }
      />
    );
  }
  const sub = a
    ? `${a.company} · ${a.title}${a.interview?.at ? ` · ${f.dayTime(a.interview.at)}` : ''}`
    : undefined;
  const loading = !a || vacancies.isPending;

  return (
    <div className="stack-24">
      <PageHeader
        title={t('prep.title')}
        back={a ? `/tracker/${a.id}` : '/today'}
        sub={sub}
        actions={
          pro &&
          tab === 'interview' && (
            <Button
              size="md"
              icon="check"
              onClick={() => {
                setStep(steps.length);
                toast(t('prep.readyDone'), { tone: 'success' });
              }}
            >
              {t('prep.ready')}
            </Button>
          )
        }
      />
      <ProGate feature="prep">
        <Tabs<PrepTab>
          value={tab}
          onChange={(x) => {
            void navigate({
              to: '.',
              search: { tab: x },
              replace: true,
              resetScroll: false,
            });
          }}
        >
          <TabList<PrepTab>
            label={t('prep.tabs.label')}
            items={(['call', 'interview', 'after'] as const).map((x) => ({
              value: x,
              label: t(`prep.tabs.${x}`),
            }))}
          />
          <TabPanel value="call">
            {loading ? (
              <Card>
                <SkeletonRows n={3} avatar={false} />
              </Card>
            ) : (
              <CallPrep a={a} v={v} />
            )}
          </TabPanel>
          <TabPanel value="interview">
            <div className="split">
              <div className="stack-24">
                <GapsCard a={a} v={v} loading={loading} />
                {!loading && <AskCard a={a} v={v} />}
              </div>
              <div className="stack-24">
                <Card title={t('prep.plan')} gap={12}>
                  <ProgressSteps steps={steps} current={step} spin={false} />
                  {step < steps.length && (
                    <div className="row">
                      <Button
                        kind="ghost"
                        onClick={() => setStep((s) => Math.min(steps.length, s + 1))}
                      >
                        {t('common:done')}: {steps[step]}
                      </Button>
                    </div>
                  )}
                </Card>
                <Card title={t('prep.questions')} gap={12}>
                  <ul data-text-style="body" className="prose-list">
                    {(t('prep.questionsList', { returnObjects: true }) as string[]).map((q) => (
                      <li key={q}>{q}</li>
                    ))}
                  </ul>
                </Card>
              </div>
            </div>
          </TabPanel>
          <TabPanel value="after">
            {a ? (
              <Debrief a={a} v={v} />
            ) : (
              <Card>
                <SkeletonRows n={3} avatar={false} />
              </Card>
            )}
          </TabPanel>
        </Tabs>
      </ProGate>
    </div>
  );
}

function GapsCard({ a, v, loading }: { a?: Application; v?: Vacancy; loading: boolean }) {
  const { t } = useT('events');
  const answers = useAdaptation((s) => (v ? s.sessions[v.id]?.answers : undefined));
  const { facts } = useFacts();
  const hint = (gap: string) => {
    const ans = answers?.[gap];
    if (ans?.kind === 'yes') {
      return t('prep.hint.told', { text: ans.text });
    }
    if (ans?.kind === 'no') {
      return t('prep.hint.no');
    }
    const fact = factsFor(facts, gap)[0];
    if (fact) {
      return t('prep.hint.memory', { text: fact.text });
    }
    return t('prep.hint.ask');
  };
  return (
    <Card title={t('prep.gaps')} gap={8}>
      {!a || loading ? (
        <SkeletonRows n={3} avatar={false} />
      ) : v ? (
        v.gaps.length === 0 ? (
          <p data-text-style="body" className="muted">
            {t('prep.noGaps')}
          </p>
        ) : (
          <>
            <div>
              {v.gaps.map((g, i) => (
                <InfoRow
                  key={g.text}
                  icon="flag"
                  title={g.text}
                  text={hint(g.text)}
                  last={i === v.gaps.length - 1}
                />
              ))}
            </div>
            <p data-text-style="body-sm" className="muted">
              {t('prep.gapsNote')}
            </p>
          </>
        )
      ) : (
        <p data-text-style="body" className="muted">
          {t('prep.noVacancy')}
        </p>
      )}
    </Card>
  );
}

function AskCard({ a, v }: { a: Application; v?: Vacancy }) {
  const { t } = useT('events');
  const r = mainResume(useResumes().data);
  const past = useDebriefs();
  const qs = interviewQuestions(v, r, past, { appId: a.id });
  return (
    <Card title={t('prep.ask.title')} gap={8}>
      {qs.length > 0 ? (
        <div>
          {qs.map((q, i) => (
            <InfoRow
              key={`${q.why}${q.text}`}
              icon={WHY_ICON[q.why]}
              title={q.text}
              text={t(`prep.ask.${q.why}`, { company: q.source })}
              last={i === qs.length - 1}
            />
          ))}
        </div>
      ) : (
        <p data-text-style="body" className="muted">
          {t('prep.ask.none')}
        </p>
      )}
    </Card>
  );
}

function CallPrep({ a, v }: { a?: Application; v?: Vacancy }) {
  const { t } = useT('events');
  const f = useFormat();
  const p = useProfile((s) => s);
  const r = mainResume(useResumes().data);
  const last = r?.experience[0];
  const salary = p.salaryTo
    ? `${f.rub(p.salary)} – ${f.rub(p.salaryTo)}`
    : t('prep.call.from', { sum: f.rub(p.salary) });
  const theirs =
    v?.salaryFrom || v?.salaryTo
      ? [v.salaryFrom && f.rub(v.salaryFrom), v.salaryTo && f.rub(v.salaryTo)]
          .filter(Boolean)
          .join(' – ')
      : undefined;
  const format = p.format === 'any' ? t('prep.call.anyFormat') : t(`common:format.${p.format}`);
  const answer: Record<(typeof CALL_TOPICS)[number], string> = {
    salary: theirs
      ? t('prep.call.salaryBoth', { mine: salary, theirs })
      : t('prep.call.salary', { mine: salary }),
    format: t('prep.call.format', { format, cities: p.cities || t('prep.call.anyCity') }),
    start: t('prep.call.start'),
    why: t('prep.call.why'),
  };
  const pitch =
    r && last
      ? t('prep.call.pitch', {
          role: r.role,
          was: last.role,
          company: last.company,
          fact: last.bullets[0] ?? '',
          target: a?.title ?? '',
        })
      : undefined;
  return (
    <div className="split">
      <Card title={t('prep.call.title')} gap={8}>
        <div>
          {CALL_TOPICS.map((k, i) => (
            <InfoRow
              key={k}
              icon="chat"
              title={t(`prep.call.q.${k}`)}
              text={answer[k]}
              last={i === CALL_TOPICS.length - 1}
            />
          ))}
        </div>
        <p data-text-style="body-sm" className="muted">
          {t('prep.call.note')}
        </p>
        <div className="row">
          <Button kind="ghost" to="/settings/profile">
            {t('prep.call.profile')}
          </Button>
        </div>
      </Card>
      <div className="stack-24">
        {pitch && (
          <Card title={t('prep.call.pitchTitle')} gap={12}>
            <blockquote data-text-style="body" className="cb-quote">
              {pitch}
            </blockquote>
            <p data-text-style="body-sm" className="muted">
              {t('prep.call.pitchNote')}
            </p>
          </Card>
        )}
        <Card title={t('prep.call.askTitle')} gap={12}>
          <ul data-text-style="body" className="prose-list">
            {(t('prep.call.askList', { returnObjects: true }) as string[]).map((q) => (
              <li key={q}>{q}</li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}

function Debrief({ a, v }: { a: Application; v?: Vacancy }) {
  const { t } = useT('events');
  const f = useFormat();
  const all = useDebriefs();
  const mine = all.find((d) => d.appId === a.id);
  const [d, setD] = useState<DebriefDraft>(() => draftOf(mine));
  const persist = useDebounced((x: DebriefDraft) => {
    if (x.how) {
      saveDebrief({
        appId: a.id,
        company: a.company,
        at: a.interview?.at ?? mine?.at,
        how: x.how,
        asked: x.asked.join('\n'),
        stuck: x.stuck.join('\n'),
        next: x.next,
      });
    }
  }, 400);
  const onDraft = (x: DebriefDraft) => {
    setD(x);
    persist(x);
  };
  const others = all.filter((x) => x.appId !== a.id);
  return (
    <div className="split">
      <Card title={t('prep.after.title')} gap={20}>
        <p data-text-style="body" className="muted">
          {t('prep.after.text')}
        </p>
        <DebriefFields value={d} onChange={onDraft} v={v} full />
        {d.how && (
          <StatusLine tone="success" icon="check">
            {t('debrief.autosaved')}
          </StatusLine>
        )}
      </Card>
      <Card title={t('prep.after.memory')} gap={8}>
        {others.length > 0 ? (
          <div>
            {others.map((d, i) => (
              <InfoRow
                key={d.appId}
                icon="refresh"
                title={`${d.company} · ${f.day(d.at)}`}
                text={
                  lines(d.stuck).length > 0
                    ? t('prep.after.wasHard', { list: f.list(lines(d.stuck)) })
                    : t('prep.after.nothingHard')
                }
                right={<Badge variant={HOW_TONE[d.how]}>{t(`after.${d.how}`)}</Badge>}
                last={i === others.length - 1}
              />
            ))}
          </div>
        ) : (
          <p data-text-style="body" className="muted">
            {t('prep.after.memoryEmpty')}
          </p>
        )}
        <p data-text-style="body-sm" className="muted">
          {t('prep.after.memoryNote')}
        </p>
      </Card>
    </div>
  );
}
