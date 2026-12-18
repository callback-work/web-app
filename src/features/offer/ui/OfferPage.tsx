import { useState } from 'react';
import { useNavigate, useParams, useSearch } from '@tanstack/react-router';
import {
  Avatar,
  Badge,
  Button,
  Card,
  FORM_GAP,
  DateInput,
  Empty,
  Icon,
  InfoRow,
  NumberInput,
  PageHeader,
  SelectField,
  SkeletonRows,
  StageBadge,
  StatusLine,
  SwitchRow,
  TabList,
  TabPanel,
  Table,
  TableBody,
  TableData,
  TableHead,
  TableHeading,
  TableRow,
  Tabs,
  TextAreaField,
  toast,
} from '@/shared/ui';
import type { IconName } from '@/shared/ui';
import { useT } from '@/shared/i18n';
import { useFormat } from '@/shared/lib/intl';
import { useDebounced } from '@/shared/lib/debounce';
import type { Application } from '@/shared/model/types';
import {
  useApplication,
  useApplications,
  useUpdateApplication,
} from '@/features/tracker/model/useTracker';
import { useVacancies } from '@/features/vacancies/model/useVacancies';
import { useProfile } from '@/features/profile/model/store';
import { ProGate } from '@/features/billing/ui/ProGate';
import { factsFor } from '@/features/memory/model/facts';
import { useFacts } from '@/features/memory/model/useFacts';
import { LetterDialog } from '@/features/events/ui/EventDialogs';
import {
  asksFor,
  counterAsk,
  netOf,
  parseOffer,
  setCurrent,
  useOfferPrefs,
  FIELDS,
} from '../model/offer';
import type { Ask, OfferTerms } from '../model/offer';

type OfferTab = 'terms' | 'compare' | 'talk';
const ASK_ICON: Record<Ask, IconName> = {
  salary: 'wallet',
  gross: 'percent',
  bonus: 'gift',
  probation: 'hourglass',
  longProbation: 'hourglass',
  contract: 'contract',
  notTk: 'contract',
  vacation: 'vacation',
  shortVacation: 'vacation',
  format: 'home',
  start: 'calendarCheck',
};
const RISK: Ask[] = ['longProbation', 'notTk', 'shortVacation'];

export function OfferPage() {
  const { id } = useParams({ strict: false }) as { id: string };
  const search = useSearch({ strict: false }) as { tab?: OfferTab };
  const navigate = useNavigate();
  const { t } = useT('offer');
  const app = useApplication(id);
  const a = app.data;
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
  const tab = search.tab ?? 'terms';
  return (
    <div className="stack-24">
      <PageHeader
        title={t('title')}
        back={a ? `/tracker/${a.id}` : '/tracker'}
        sub={a ? `${a.company} · ${a.title}` : undefined}
      />
      <ProGate feature="offer">
        {a ? (
          <Tabs<OfferTab>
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
            <TabList<OfferTab>
              label={t('tabs.label')}
              items={(['terms', 'compare', 'talk'] as const).map((x) => ({
                value: x,
                label: t(`tabs.${x}`),
              }))}
            />
            <TabPanel value="terms">
              <Terms key={a.id} a={a} />
            </TabPanel>
            <TabPanel value="compare">
              <Compare a={a} />
            </TabPanel>
            <TabPanel value="talk">
              <Talk a={a} />
            </TabPanel>
          </Tabs>
        ) : (
          <Card>
            <SkeletonRows n={4} avatar={false} />
          </Card>
        )}
      </ProGate>
    </div>
  );
}

function useOfferDraft(a: Application) {
  const update = useUpdateApplication();
  const [o, setO] = useState<OfferTerms>(a.offer ?? {});
  const persist = useDebounced((next: OfferTerms) =>
    update.mutate({ id: a.id, patch: { offer: { ...next, salary: next.salary ?? 0 } } }),
  );
  const set = (patch: OfferTerms) => {
    const next = { ...o, ...patch };
    setO(next);
    persist(next);
  };
  return [o, set] as const;
}

const day = (iso?: string) => iso?.slice(0, 10) ?? '';
const iso = (d: string) => (d ? new Date(`${d}T12:00`).toISOString() : undefined);

function Terms({ a }: { a: Application }) {
  const { t } = useT('offer');
  const f = useFormat();
  const [o, save] = useOfferDraft(a);
  const [text, setText] = useState(o.text ?? '');
  const [letter, setLetter] = useState(false);
  const net = netOf(o);
  const asks = asksFor(o);
  const onRead = () => {
    const found = parseOffer(text);
    const n = FIELDS.filter((k) => found[k] !== undefined).length;
    save({ ...found, salary: found.salary ?? o.salary });
    toast(n ? t('text.found', { n, of: FIELDS.length }) : t('text.nothing'), {
      tone: n ? 'success' : undefined,
    });
  };
  const questions = asks.map((k) => t(`ask.${k}.q`));
  return (
    <div className="stack-24">
      <Card title={t('text.title')} gap={12}>
        <TextAreaField
          label={t('text.label')}
          hint={t('text.hint')}
          value={text}
          onChange={(v) => setText(v)}
          rows={5}
        />
        <div className="row">
          <Button size="md" kind="ghost" disabled={!text.trim()} onClick={onRead}>
            {t('text.read')}
          </Button>
        </div>
      </Card>
      <div className="split">
        <Card title={t('fields.title')} gap={FORM_GAP}>
          <div className="split split-even">
            <NumberInput
              label={t('fields.salary')}
              value={o.salary || Number.NaN}
              onChange={(v) => save({ salary: v || 0 })}
            />
            <SelectField<'gross' | 'net'>
              label={t('fields.gross')}
              value={o.gross === false ? 'net' : 'gross'}
              onChange={(v) => save({ gross: v === 'gross' })}
              options={[
                { value: 'gross', label: t('fields.beforeTax') },
                { value: 'net', label: t('fields.afterTax') },
              ]}
            />
          </div>
          <div className="split split-even">
            <NumberInput
              label={t('fields.bonus')}
              hint={t('fields.bonusHint')}
              value={o.bonus === undefined ? Number.NaN : Math.round(o.bonus * 100)}
              max={300}
              onChange={(v) => save({ bonus: v ? v / 100 : undefined })}
            />
            <NumberInput
              label={t('fields.probation')}
              hint={t('fields.months')}
              value={o.probation ?? Number.NaN}
              max={12}
              onChange={(v) => save({ probation: Number.isNaN(v) ? undefined : v })}
            />
          </div>
          <div className="split split-even">
            <SelectField<string>
              label={t('fields.contract')}
              value={o.contract ?? ''}
              onChange={(v) => save({ contract: (v || undefined) as OfferTerms['contract'] })}
              options={[
                { value: '', label: t('fields.unknown') },
                ...(['tk', 'gph', 'self', 'ip'] as const).map((k) => ({
                  value: k,
                  label: t(`contract.${k}`),
                })),
              ]}
            />
            <SelectField<string>
              label={t('fields.format')}
              value={o.format ?? ''}
              onChange={(v) => save({ format: (v || undefined) as OfferTerms['format'] })}
              options={[
                { value: '', label: t('fields.unknown') },
                ...(['office', 'hybrid', 'remote'] as const).map((k) => ({
                  value: k,
                  label: t(`format.${k}`),
                })),
              ]}
            />
          </div>
          <div className="split split-even">
            <NumberInput
              label={t('fields.vacation')}
              hint={t('fields.days')}
              value={o.vacation ?? Number.NaN}
              max={60}
              onChange={(v) => save({ vacation: Number.isNaN(v) ? undefined : v })}
            />
            <DateInput
              label={t('fields.start')}
              value={day(o.start)}
              onChange={(v) => save({ start: iso(v) })}
            />
          </div>
          <div className="split split-even">
            <DateInput
              label={t('fields.deadline')}
              value={day(o.deadline)}
              onChange={(v) => save({ deadline: iso(v) })}
              hint={t('fields.remind')}
            />
            <div />
          </div>
          <SwitchRow
            label={t('fields.dms')}
            checked={Boolean(o.dms)}
            onChange={(v) => save({ dms: v })}
          />
        </Card>
        <div className="stack-24">
          <Card title={t('net.title')} gap={8}>
            {net ? (
              <>
                <div className="cb-company-kpis">
                  <div>
                    <div data-text-style="body-sm" className="muted">
                      {t('net.month')}
                    </div>
                    <div data-text-style="heading-sm">{f.rub(net.month)}</div>
                  </div>
                  <div>
                    <div data-text-style="body-sm" className="muted">
                      {o.bonus ? t('net.yearBonus') : t('net.year')}
                    </div>
                    <div data-text-style="heading-sm">{f.rub(net.year)}</div>
                  </div>
                </div>
                <p data-text-style="body-sm" className="muted">
                  {o.gross === false
                    ? t('net.already')
                    : net.flat
                      ? t(`net.flat.${o.contract}`)
                      : t('net.scale', { rate: f.percent(net.taxRate) })}
                </p>
              </>
            ) : (
              <p data-text-style="body" className="muted">
                {t('net.empty')}
              </p>
            )}
          </Card>
          <Card title={t('ask.title')} gap={8}>
            {asks.length > 0 ? (
              <>
                <div>
                  {asks.map((k, i) => (
                    <InfoRow
                      key={k}
                      icon={ASK_ICON[k]}
                      tile
                      title={
                        <span className="row" style={{ gap: 8 }}>
                          {t(`ask.${k}.title`)}
                          {RISK.includes(k) && <Badge variant="warning">{t('ask.risk')}</Badge>}
                        </span>
                      }
                      text={t(`ask.${k}.why`)}
                      last={i === asks.length - 1}
                    />
                  ))}
                </div>
                <div className="row">
                  <Button kind="ghost" icon="mail" onClick={() => setLetter(true)}>
                    {t('ask.letter')}
                  </Button>
                </div>
              </>
            ) : (
              <p data-text-style="body">{t('ask.none')}</p>
            )}
          </Card>
        </div>
      </div>
      <LetterDialog
        app={a}
        open={letter}
        onClose={() => setLetter(false)}
        title={t('ask.letterTitle')}
        draft={t('ask.draft', { title: a.title, list: questions.map((q) => `— ${q}`).join('\n') })}
      />
    </div>
  );
}

function useOtherOffers(a: Application) {
  return (useApplications().data ?? []).filter(
    (x) => x.id !== a.id && !x.archived && x.status === 'offer',
  );
}

interface Row {
  key: string;
  get: (o: OfferTerms, net?: number, year?: number) => string | undefined;
  score?: (o: OfferTerms, net?: number, year?: number) => number | undefined;
}

function Compare({ a }: { a: Application }) {
  const { t } = useT('offer');
  const f = useFormat();
  const prefs = useOfferPrefs();
  const others = useOtherOffers(a);
  const open = (useApplications().data ?? []).filter(
    (x) => !x.archived && x.id !== a.id && ['invited', 'interview', 'test_task'].includes(x.status),
  );
  const [letterFor, setLetterFor] = useState<Application>();
  const none: OfferTerms = {};
  const cols = [
    ...[a, ...others].map((x) => {
      const o = x.offer ?? {};
      const n = netOf(o);
      return { id: x.id, name: x.company, o, net: n?.month, year: n?.year };
    }),
    ...(prefs.current
      ? [
          {
            id: 'current',
            name: t('compare.current'),
            o: none,
            net: prefs.current,
            year: prefs.current * 12,
          },
        ]
      : []),
  ];
  const rows: Row[] = [
    { key: 'net', get: (_, n) => (n ? f.rub(n) : undefined), score: (_, n) => n },
    { key: 'year', get: (_, __, y) => (y ? f.rub(y) : undefined), score: (_, __, y) => y },
    {
      key: 'probation',
      get: (o) =>
        o.probation === undefined
          ? undefined
          : o.probation
            ? t('compare.months', { count: o.probation })
            : t('compare.noProbation'),
      score: (o) => (o.probation === undefined ? undefined : -o.probation),
    },
    {
      key: 'vacation',
      get: (o) => (o.vacation === undefined ? undefined : t('compare.days', { count: o.vacation })),
      score: (o) => o.vacation,
    },
    { key: 'format', get: (o) => (o.format ? t(`format.${o.format}`) : undefined) },
    {
      key: 'contract',
      get: (o) => (o.contract ? t(`contract.${o.contract}`) : undefined),
      score: (o) => (o.contract ? (o.contract === 'tk' ? 1 : 0) : undefined),
    },
    {
      key: 'dms',
      get: (o) => (o.dms === undefined ? undefined : o.dms ? t('compare.yes') : t('compare.no')),
      score: (o) => (o.dms === undefined ? undefined : Number(o.dms)),
    },
    { key: 'deadline', get: (o) => (o.deadline ? f.day(o.deadline) : undefined) },
  ];
  const best = (r: Row) => {
    const score = r.score;
    if (!score || cols.length < 2) {
      return new Set<string>();
    }
    const vals = cols
      .map((c) => ({
        id: c.id,
        v:
          c.id === 'current' && r.key !== 'net' && r.key !== 'year'
            ? undefined
            : score(c.o, c.net, c.year),
      }))
      .filter((x) => x.v !== undefined) as Array<{ id: string; v: number }>;
    if (vals.length < 2) {
      return new Set<string>();
    }
    const top = Math.max(...vals.map((x) => x.v));
    return vals.every((x) => x.v === top)
      ? new Set<string>()
      : new Set(vals.filter((x) => x.v === top).map((x) => x.id));
  };
  const deadline = a.offer?.deadline;
  return (
    <div className="stack-24">
      <Card title={t('compare.title')} gap={16}>
        <p data-text-style="body" className="muted">
          {cols.length < 2 ? t('compare.single') : t('compare.text')}
        </p>
        <div className="cb-table-scroll">
          <Table className="cb-compare">
            <TableHead>
              <TableRow>
                <TableHeading scope="col">
                  <span className="sr-only">{t('compare.term')}</span>
                </TableHeading>
                {cols.map((c) => (
                  <TableHeading key={c.id} scope="col">
                    <span className="row" style={{ gap: 8 }}>
                      {c.id !== 'current' && <Avatar name={c.name} size="sm" />}
                      {c.name}
                    </span>
                  </TableHeading>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {rows.map((r) => {
                const b = best(r);
                return (
                  <TableRow key={r.key}>
                    <TableHeading scope="row">{t(`compare.rows.${r.key}`)}</TableHeading>
                    {cols.map((c) => {
                      const v =
                        c.id === 'current' && r.key !== 'net' && r.key !== 'year'
                          ? undefined
                          : r.get(c.o, c.net, c.year);
                      return (
                        <TableData key={c.id} data-best={b.has(c.id) || undefined}>
                          {v ? (
                            <span className="row" style={{ gap: 6 }}>
                              {v}
                              {b.has(c.id) && (
                                <Icon name="check" size="sm" aria-label={t('compare.best')} />
                              )}
                            </span>
                          ) : (
                            <span className="muted">—</span>
                          )}
                        </TableData>
                      );
                    })}
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
        <div className="cb-form-narrow">
          <NumberInput
            label={t('compare.currentLabel')}
            hint={t('compare.currentHint')}
            value={prefs.current ?? Number.NaN}
            onChange={(v) => setCurrent(v || undefined)}
          />
        </div>
      </Card>
      <Card title={t('sync.title')} gap={12}>
        <p data-text-style="body" className="muted">
          {deadline ? t('sync.textBy', { date: f.day(deadline) }) : t('sync.text')}
        </p>
        {open.length > 0 ? (
          <div>
            {open.map((x, i) => (
              <InfoRow
                key={x.id}
                title={x.company}
                text={x.title}
                last={i === open.length - 1}
                right={
                  <>
                    <StageBadge status={x.status} size="sm" />
                    <Button kind="ghost" icon="mail" onClick={() => setLetterFor(x)}>
                      {t('sync.ask')}
                    </Button>
                  </>
                }
              />
            ))}
          </div>
        ) : (
          <p data-text-style="body">{t('sync.none')}</p>
        )}
        {!deadline && (
          <StatusLine tone="info" action={{ label: t('sync.setDeadline'), to: `/offer/${a.id}` }}>
            {t('sync.noDeadline')}
          </StatusLine>
        )}
      </Card>
      {letterFor && (
        <LetterDialog
          app={letterFor}
          open
          onClose={() => setLetterFor(undefined)}
          title={t('sync.letterTitle')}
          draft={t(deadline ? 'sync.draftBy' : 'sync.draft', {
            title: letterFor.title,
            date: deadline ? f.day(deadline) : '',
          })}
        />
      )}
    </div>
  );
}

function Talk({ a }: { a: Application }) {
  const { t } = useT('offer');
  const f = useFormat();
  const profile = useProfile((p) => p);
  const prefs = useOfferPrefs();
  const v = (useVacancies().data ?? []).find((x) => x.id === a.vacancyId);
  const others = useOtherOffers(a);
  const { facts } = useFacts();
  const [letter, setLetter] = useState(false);
  const o: OfferTerms = a.offer ?? {};
  const otherBest = Math.max(0, ...others.map((x) => x.offer?.salary ?? 0)) || undefined;
  const ask = counterAsk(o, { floor: profile.salary, rangeTop: v?.salaryTo, otherBest });
  const fact = (v?.matched ?? []).flatMap((s) => factsFor(facts, s))[0] ?? facts[0];
  const candidates: Array<{ key: string; value?: number; text?: string }> = [
    { key: 'offer', value: o.salary },
    { key: 'floor', value: profile.salary },
    {
      key: 'range',
      value: v?.salaryTo,
      text: v?.salaryFrom
        ? `${f.rub(v.salaryFrom)} – ${v.salaryTo ? f.rub(v.salaryTo) : '…'}`
        : undefined,
    },
    { key: 'other', value: otherBest },
    { key: 'current', value: prefs.current },
  ];
  const anchors = candidates.flatMap(({ value, ...x }) => (value ? [{ ...x, value }] : []));
  const script = ask
    ? t('talk.script', {
        title: a.title,
        fact: fact ? t('talk.fact', { text: fact.text.replace(/[.\s]+$/, '') }) : '',
        sum: f.rub(ask.sum),
        reason: t(`talk.reason.${ask.basis}`),
      })
    : t('talk.scriptTerms', { title: a.title });
  return (
    <div className="split">
      <Card title={t('talk.anchors')} gap={8}>
        {anchors.length > 0 ? (
          <div>
            {anchors.map((x, i) => (
              <InfoRow
                key={x.key}
                title={t(`talk.anchor.${x.key}`)}
                text={t(`talk.anchorWhy.${x.key}`)}
                last={i === anchors.length - 1}
                right={<span data-text-style="label-lg">{x.text ?? f.rub(x.value)}</span>}
              />
            ))}
          </div>
        ) : (
          <p data-text-style="body" className="muted">
            {t('talk.noAnchors')}
          </p>
        )}
        <p data-text-style="body-sm" className="muted">
          {t('talk.honest')}
        </p>
      </Card>
      <div className="stack-24">
        <Card
          title={ask ? t('talk.askTitle', { sum: f.rub(ask.sum) }) : t('talk.termsTitle')}
          gap={12}
          tint="white"
        >
          <p data-text-style="body" className="muted">
            {ask
              ? t(`talk.basis.${ask.basis}`, { sum: f.rub(ask.sum) })
              : o.salary
                ? t('talk.above')
                : t('talk.noSalary')}
          </p>
          {o.salary ? (
            <blockquote
              data-text-style="body"
              className="cb-quote"
              style={{ whiteSpace: 'pre-line' }}
            >
              {script}
            </blockquote>
          ) : null}
          {o.salary ? (
            <div className="row-wrap">
              <Button kind="ghost" icon="mail" onClick={() => setLetter(true)}>
                {t('talk.letter')}
              </Button>
            </div>
          ) : null}
        </Card>
        <Card title={t('talk.ifNo')} gap={12}>
          <ul data-text-style="body" className="prose-list">
            {(t('talk.ifNoList', { returnObjects: true }) as string[]).map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
          <p data-text-style="body-sm" className="muted">
            {t('talk.tips')}
          </p>
        </Card>
      </div>
      <LetterDialog
        app={a}
        open={letter}
        onClose={() => setLetter(false)}
        title={t('talk.letterTitle')}
        draft={script}
      />
    </div>
  );
}
