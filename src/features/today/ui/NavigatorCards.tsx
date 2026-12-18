import { Badge, Bar, Button, Card, InfoRow, StatusLine, toast } from '@/shared/ui';
import { useT } from '@/shared/i18n';
import { useFormat } from '@/shared/lib/intl';
import type { Application, Vacancy } from '@/shared/model/types';
import { useAdaptation } from '@/features/adaptation/model/store';
import { useDebriefs } from '@/features/events/model/debrief';
import { factsFor } from '@/features/memory/model/facts';
import { useFacts } from '@/features/memory/model/useFacts';
import { diagnose } from '../model/diagnosis';
import type { Diagnosis } from '../model/diagnosis';
import {
  adherence,
  dayOf,
  endExperiment,
  endsAt,
  extendExperiment,
  outcome,
  startExperiment,
  useExperiment,
  usePastExperiments,
} from '../model/experiment';
import type { Rate } from '../model/experiment';
import { resetAdviceTally, resting, useAdviceTally, weight } from '../model/weights';

const ICON = { unseen: 'eye', noInvite: 'mail', afterInterview: 'chat', gap: 'flag' } as const;
const TO = {
  adaptAll: '/vacancies',
  topFit: '/vacancies',
  prepEach: '/tracker',
  closeGap: '/memory',
} as const;

export function DiagnosisCard({ apps, vacancies }: { apps: Application[]; vacancies: Vacancy[] }) {
  const { t } = useT('today');
  const debriefs = useDebriefs();
  const { facts } = useFacts();
  const exp = useExperiment();
  const found = diagnose(apps, vacancies, debriefs, {
    backed: (s) => factsFor(facts, s).length > 0,
  });
  const vars = (d: Diagnosis) => ({ n: d.n, of: d.of, skill: d.skill ?? '' });
  return (
    <Card title={t('nav2.title')} gap={12}>
      <p data-text-style="body" className="muted">
        {t('nav2.text')}
      </p>
      {found.length > 0 ? (
        <div>
          {found.map((d, i) => (
            <InfoRow
              key={d.kind}
              icon={ICON[d.kind]}
              title={t(`advice.${d.kind}.title`, vars(d))}
              text={t(`nav2.why.${d.kind}`, vars(d))}
              last={i === found.length - 1}
              right={
                exp?.diag === d.kind ? (
                  <Badge variant="info">{t('nav2.running')}</Badge>
                ) : (
                  <Button
                    kind="ghost"
                    icon="flask"
                    disabled={Boolean(exp)}
                    onClick={() => {
                      startExperiment(d.kind, d.skill);
                      toast(t('nav2.started'), { tone: 'success' });
                    }}
                  >
                    {t('nav2.try')}
                  </Button>
                )
              }
            />
          ))}
        </div>
      ) : (
        <p data-text-style="body">{t('nav2.none')}</p>
      )}
      {exp && found.some((d) => d.kind !== exp.diag) && (
        <p data-text-style="body-sm" className="muted">
          {t('nav2.oneAtATime')}
        </p>
      )}
    </Card>
  );
}

const pct = (r: Rate, f: ReturnType<typeof useFormat>, of: string) =>
  r.of ? `${f.percent(r.n / r.of)} · ${of}` : '—';

export function ExperimentCard({ apps, vacancies }: { apps: Application[]; vacancies: Vacancy[] }) {
  const { t } = useT('today');
  const f = useFormat();
  const exp = useExperiment();
  const past = usePastExperiments();
  const sessions = useAdaptation((s) => s.sessions);
  const debriefs = useDebriefs();
  const { facts } = useFacts();
  if (!exp) {
    return past.length > 0 ? (
      <Card title={t('exp.title')} gap={8}>
        <p data-text-style="body" className="muted">
          {t('exp.idle')}
        </p>
        <div>
          {past.slice(0, 3).map((p, i) => (
            <InfoRow
              key={p.startedAt}
              icon="flask"
              title={t(`exp.kind.${p.kind}`, { skill: p.skill ?? '' })}
              text={`${f.day(p.startedAt)} · ${t(`exp.verdict.${p.verdict}`)}`}
              last={i === Math.min(past.length, 3) - 1}
            />
          ))}
        </div>
      </Card>
    ) : null;
  }
  const closed =
    exp.kind === 'closeGap' && exp.skill ? factsFor(facts, exp.skill).length > 0 : false;
  const o = outcome(exp, apps, closed);
  const did = adherence(exp, apps, { sessions, vacancies, debriefs });
  const day = dayOf(exp);
  const over = o.verdict !== 'notYet';
  return (
    <Card
      title={t('exp.title')}
      gap={12}
      tint={over ? 'amber' : undefined}
      aside={
        <span data-text-style="body-sm" className="muted">
          {over
            ? t('exp.ended', { date: f.day(new Date(endsAt(exp))) })
            : t('exp.day', { day, days: exp.days })}
        </span>
      }
    >
      <p data-text-style="label-lg">{t(`exp.kind.${exp.kind}`, { skill: exp.skill ?? '' })}</p>
      <p data-text-style="body" className="muted">
        {t(`exp.how.${exp.kind}`, { skill: exp.skill ?? '' })}
      </p>
      {!over && <Bar value={day} max={exp.days} color="var(--color-blue-accent-500)" />}
      {exp.kind !== 'closeGap' && (
        <div className="cb-company-kpis">
          <div>
            <div data-text-style="body-sm" className="muted">
              {t(`exp.metric.${exp.diag}`)} · {t('exp.before')}
            </div>
            <div data-text-style="heading-sm">
              {pct(o.before, f, t('exp.of', { n: o.before.n, of: o.before.of }))}
            </div>
          </div>
          <div>
            <div data-text-style="body-sm" className="muted">
              {t(`exp.metric.${exp.diag}`)} · {t('exp.during')}
            </div>
            <div data-text-style="heading-sm">
              {pct(o.during, f, t('exp.of', { n: o.during.n, of: o.during.of }))}
            </div>
          </div>
          {did.of > 0 && (
            <div>
              <div data-text-style="body-sm" className="muted">
                {t(`exp.did.${exp.kind}`)}
              </div>
              <div data-text-style="heading-sm">{t('exp.of', { n: did.n, of: did.of })}</div>
            </div>
          )}
        </div>
      )}
      {over && (
        <StatusLine
          tone={
            o.verdict === 'better' || o.verdict === 'done'
              ? 'success'
              : o.verdict === 'worse'
                ? 'warning'
                : 'neutral'
          }
        >
          {t(`exp.result.${o.verdict}`)}
        </StatusLine>
      )}
      {over && did.of > 0 && did.n / did.of < 0.5 && (
        <p data-text-style="body-sm" className="muted">
          {t('exp.lowAdherence')}
        </p>
      )}
      <p data-text-style="body-sm" className="muted">
        {t('exp.honest')}
      </p>
      <div className="row-wrap">
        {!over && (
          <Button kind="ghost" to={TO[exp.kind]}>
            {t(`exp.go.${exp.kind}`)}
          </Button>
        )}
        {over && (o.verdict === 'few' || o.verdict === 'same') && (
          <Button
            kind="ghost"
            onClick={() => {
              extendExperiment();
              toast(t('exp.extended'));
            }}
          >
            {t('exp.extend')}
          </Button>
        )}
        {over && (
          <Button
            onClick={() => {
              endExperiment(o.verdict);
              toast(t('exp.saved'));
            }}
          >
            {o.verdict === 'better' || o.verdict === 'done' ? t('exp.keep') : t('exp.finish')}
          </Button>
        )}
        {!over && (
          <Button kind="transparent" onClick={() => endExperiment('notYet')}>
            {t('exp.stop')}
          </Button>
        )}
      </div>
    </Card>
  );
}

export function TuningNote() {
  const { t } = useT('today');
  const kinds = useAdviceTally();
  const rest = Object.entries(kinds)
    .filter(([, v]) => resting(v))
    .map(([k]) => k);
  const liked = Object.entries(kinds)
    .filter(([, v]) => v.done >= 2 && weight(v) >= 0.6)
    .map(([k]) => k);
  if (rest.length === 0 && liked.length === 0) {
    return null;
  }
  const names = (ks: string[]) => ks.map((k) => `«${t(`advice.${k}.short`)}»`).join(', ');
  return (
    <StatusLine
      tone="neutral"
      icon="info"
      action={{
        label: t('tuning.reset'),
        onClick: () => {
          resetAdviceTally();
          toast(t('tuning.wasReset'));
        },
      }}
    >
      {[
        rest.length > 0 && t('tuning.rest', { list: names(rest) }),
        liked.length > 0 && t('tuning.liked', { list: names(liked) }),
      ]
        .filter(Boolean)
        .join(' ')}
    </StatusLine>
  );
}
