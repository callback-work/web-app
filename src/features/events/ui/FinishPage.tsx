import { useState } from 'react';
import { useSearch } from '@tanstack/react-router';
import {
  Avatar,
  Button,
  Card,
  InfoRow,
  Modal,
  NavList,
  NavRow,
  PageHeader,
  StatusLine,
  toast,
} from '@/shared/ui';
import { useT } from '@/shared/i18n';
import { useFormat } from '@/shared/lib/intl';
import type { Application } from '@/shared/model/types';
import { firstSent, useApplications } from '@/features/tracker/model/useTracker';
import { useVacancies } from '@/features/vacancies/model/useVacancies';
import { useAdaptation } from '@/features/adaptation/model/store';
import { useCloseSearch, useFinished, useReopenSearch } from '../model/finish';
import { LetterDialog } from './EventDialogs';
import { ShareCard } from './ShareCard';

export function FinishPage() {
  const { t } = useT('events');
  const f = useFormat();
  const { company } = useSearch({ strict: false }) as { company?: string };
  const apps = (useApplications().data ?? []).filter((a) => a.status !== 'saved');
  const replied = apps.filter((a) => a.history.some((h) => h.source === 'mail')).length;
  const interviews = apps.filter((a) => a.history.some((h) => h.status === 'interview')).length;
  const offers = apps.filter((a) => a.status === 'offer').length;
  const [drafts, setDrafts] = useState(false);
  const done = useFinished();
  const close = useCloseSearch();
  const reopen = useReopenSearch();
  const lessons = useLessons(apps);
  const inProgress = apps.filter(
    (a) =>
      (!a.archived || done?.archived.includes(a.id)) &&
      a.company !== company &&
      ['invited', 'interview', 'test_task'].includes(a.status),
  );
  const start = apps
    .map((a) => firstSent(a))
    .filter((x): x is string => Boolean(x))
    .toSorted((x, y) => Number(x > y) - Number(x < y))[0];
  const weeks = start
    ? Math.max(
        1,
        Math.round(
          ((done ? new Date(done.at) : new Date()).getTime() - new Date(start).getTime()) /
            (7 * 86_400_000),
        ),
      )
    : 0;
  const [letter, setLetter] = useState<Application | null>(null);
  const stats = [
    { k: 'apps', v: apps.length, s: '' },
    {
      k: 'replies',
      v: replied,
      s: apps.length > 0 ? t('finish.repliesSub', { pct: f.percent(replied / apps.length) }) : '',
    },
    { k: 'interviews', v: interviews, s: '' },
    { k: 'offers', v: offers, s: '' },
  ];
  return (
    <div className="stack-24">
      <PageHeader
        title={t('finish.title')}
        sub={
          [
            company && t('finish.sub', { company }),
            weeks > 0 &&
              start &&
              t('finish.took', {
                weeks: t('today:weekPage.weeks', { count: weeks }),
                date: f.day(start),
              }),
          ]
            .filter(Boolean)
            .join('. ') || undefined
        }
        actions={
          <Button size="md" kind="ghost" to="/today">
            {t('finish.back')}
          </Button>
        }
      />
      <div className="cb-kpis">
        {stats.map((s) => (
          <Card key={s.k} title={t(`finish.${s.k}`)} gap={8} headingLevel={2}>
            <div data-text-style="heading-lg">{f.number(s.v)}</div>
            {s.s && (
              <div data-text-style="body-sm" className="muted">
                {s.s}
              </div>
            )}
          </Card>
        ))}
      </div>
      <Card title={t('finish.worked')} gap={8}>
        {lessons.length > 0 ? (
          <ul data-text-style="body" className="prose-list">
            {lessons.map((l) => (
              <li key={l}>{l}</li>
            ))}
          </ul>
        ) : (
          <p data-text-style="body" className="muted">
            {t('finish.fewData')}
          </p>
        )}
        <p data-text-style="body-sm" className="muted">
          {t('finish.workedNote')}
        </p>
      </Card>
      <Card title={t('finish.close')} gap={12}>
        {done ? (
          <StatusLine
            tone="success"
            icon="check"
            action={{
              label: t('finish.reopen'),
              onClick: () =>
                reopen.mutate(
                  { restore: true },
                  { onSuccess: () => toast(t('finish.reopened'), { icon: 'refresh' }) },
                ),
            }}
          >
            {t('finish.closed', { date: f.day(done.at), remind: f.day(done.remindAt) })}
          </StatusLine>
        ) : (
          <>
            <p data-text-style="body">{t('finish.closeText')}</p>
            <div className="row">
              <Button
                size="md"
                icon="check"
                loading={close.isPending}
                onClick={() =>
                  close.mutate(
                    { note: t('finish.archiveNote'), company },
                    {
                      onSuccess: (ids) =>
                        toast(t('finish.closedToast', { count: ids.length }), { tone: 'success' }),
                    },
                  )
                }
              >
                {t('finish.closeBtn')}
              </Button>
            </div>
          </>
        )}
      </Card>
      {weeks > 0 && <ShareCard n={{ weeks, apps: apps.length, interviews, offers }} />}
      <Card title={t('finish.last')} gap={4}>
        <div>
          {inProgress.length > 0 && (
            <InfoRow
              icon="mail"
              title={t('finish.tell')}
              text={t('finish.tellText', { list: f.list(inProgress.map((a) => a.company)) })}
              right={
                <Button kind="ghost" onClick={() => setDrafts(true)}>
                  {t('finish.tellBtn')}
                </Button>
              }
            />
          )}
          <InfoRow
            icon="eye"
            title={t('finish.hide')}
            text={t('finish.hideText')}
            right={
              <Button kind="ghost" to="/help">
                {t('finish.hideBtn')}
              </Button>
            }
          />
          <InfoRow
            icon="shield"
            title={t('finish.data')}
            text={t('finish.dataText')}
            right={
              <Button kind="ghost" to="/settings/privacy">
                {t('finish.dataBtn')}
              </Button>
            }
            last
          />
        </div>
      </Card>
      <Modal
        open={drafts}
        onClose={() => setDrafts(false)}
        title={t('finish.tell')}
        sub={t('finish.draftsSub')}
        width={520}
      >
        <NavList>
          {inProgress.map((a, i) => (
            <NavRow
              key={a.id}
              left={<Avatar name={a.company} />}
              title={a.company}
              sub={a.title}
              last={i === inProgress.length - 1}
              onClick={() => {
                setDrafts(false);
                setLetter(a);
              }}
            />
          ))}
        </NavList>
      </Modal>
      {letter && (
        <LetterDialog
          key={letter.id}
          app={letter}
          open
          onClose={() => {
            setLetter(null);
            setDrafts(true);
          }}
          title={t('finish.tell')}
          draft={t('finish.declineDraft', { title: letter.title })}
        />
      )}
    </div>
  );
}

function useLessons(apps: Application[]): string[] {
  const { t } = useT('events');
  const f = useFormat();
  const vacancies = useVacancies().data ?? [];
  const sessions = useAdaptation((s) => s.sessions);
  const replied = (a: Application) =>
    a.history.some(
      (h) =>
        h.source === 'mail' || ['test_task', 'invited', 'interview', 'offer'].includes(h.status),
    );
  const rate = (xs: Application[]) => xs.filter(replied).length / xs.length;
  const out: string[] = [];
  const bySource = [...new Set(apps.map((a) => a.source))]
    .map((src): [string, Application[]] => [src, apps.filter((a) => a.source === src)])
    .filter(([, xs]) => xs.length >= 3);
  if (bySource.length >= 2) {
    const [best, xs] = bySource.toSorted((a, b) => rate(b[1]) - rate(a[1]))[0];
    out.push(
      t('finish.lesson.source', { source: t(`common:source.${best}`), pct: f.percent(rate(xs)) }),
    );
  }
  const adapted = apps.filter((a) => a.vacancyId && sessions[a.vacancyId]?.generatedAt);
  const plain = apps.filter((a) => !adapted.includes(a));
  if (adapted.length >= 3 && plain.length >= 3) {
    out.push(
      t('finish.lesson.adapted', { a: f.percent(rate(adapted)), b: f.percent(rate(plain)) }),
    );
  }
  const scored = apps.flatMap((a) => {
    const v = vacancies.find((x) => x.id === a.vacancyId);
    return v ? [{ a, v }] : [];
  });
  const invited = scored.filter((x) =>
    x.a.history.some((h) => ['invited', 'interview', 'offer'].includes(h.status)),
  );
  const rest = scored.filter((x) => !invited.includes(x));
  const avg = (xs: typeof scored) => Math.round(xs.reduce((s, x) => s + x.v.score, 0) / xs.length);
  if (invited.length >= 3 && rest.length >= 3) {
    out.push(t('finish.lesson.score', { a: avg(invited), b: avg(rest) }));
  }
  return out;
}
