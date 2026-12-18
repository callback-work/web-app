import { useMemo } from 'react';
import { useNavigate, useSearch } from '@tanstack/react-router';
import {
  Avatar,
  Badge,
  Button,
  Card,
  DotsMenu,
  Empty,
  ListRow,
  PageHeader,
  QueryView,
  Segmented,
  SkeletonRows,
  StatusLine,
  toast,
} from '@/shared/ui';
import { useT } from '@/shared/i18n';
import { useFormat } from '@/shared/lib/intl';
import type { Format } from '@/shared/lib/intl';
import { useDemo } from '@/shared/lib/demo';
import type { Vacancy } from '@/shared/model/types';
import type { TFunction } from 'i18next';
import { useAdaptation } from '@/features/adaptation/model/store';
import { excluded } from '../model/rank';
import { retryRescore, stopRescore, useRescore } from '../model/rescore';
import {
  filterVacancies,
  isFresh,
  useHideVacancy,
  useSaveVacancy,
  useVacancies,
} from '../model/useVacancies';
import type { VacancyFilter } from '../model/useVacancies';
import { AddVacancyDialog } from './AddVacancyDialog';
import { Score } from './Score';
import { useProfile } from '@/features/profile/model/store';

export function placeLine(v: Vacancy, t: TFunction, f: Format) {
  const salary =
    v.salaryFrom && v.salaryTo
      ? t('common:salary.range', { from: f.rub(v.salaryFrom), to: f.rub(v.salaryTo) })
      : v.salaryFrom
        ? t('common:salary.from', { from: f.rub(v.salaryFrom) })
        : v.salaryTo
          ? t('common:salary.to', { to: f.rub(v.salaryTo) })
          : t('common:salary.none');
  return [v.city && `${v.city}, ${t(`common:format.${v.format}`)}`, salary]
    .filter(Boolean)
    .join(' · ');
}

export function VacanciesPage() {
  const { t } = useT('vacancies');
  const search = useSearch({ strict: false }) as {
    add?: boolean;
    url?: string;
    filter?: VacancyFilter;
  };
  const navigate = useNavigate();
  const filter: VacancyFilter = search.filter ?? 'fresh';
  const q = useVacancies();
  const sessions = useAdaptation((s) => s.sessions);
  const preparing = useMemo(() => Object.keys(sessions), [sessions]);
  const screen = useDemo((s) => s.screen);
  const rescore = useRescore();
  const profile = useProfile((p) => p);
  const setSearch = (patch: Record<string, unknown>) =>
    void navigate({
      to: '/vacancies',
      search: { ...search, ...patch } as never,
      replace: true,
      resetScroll: false,
    });

  const counts = useMemo(() => {
    const list = q.data ?? [];
    return {
      fresh: filterVacancies(list, 'fresh', preparing).length,
      saved: filterVacancies(list, 'saved', preparing).length,
      prep: filterVacancies(list, 'prep', preparing).length,
    };
  }, [q.data, preparing]);
  const freshToday = (q.data ?? []).filter(isFresh).length;

  return (
    <div className="stack-24">
      <PageHeader
        title={t('title')}
        actions={
          <Button size="md" icon="plus" onClick={() => setSearch({ add: true })}>
            {t('add')}
          </Button>
        }
      />
      {q.isSuccess && q.data.length > 0 && (
        <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
          <Segmented<VacancyFilter>
            label={t('filters.label')}
            value={filter}
            onChange={(v) => setSearch({ filter: v === 'fresh' ? undefined : v })}
            items={(['fresh', 'saved', 'prep'] as const).map((v) => ({
              value: v,
              label: t(`filters.${v}`),
              count: counts[v],
            }))}
          />
          <span data-text-style="body-sm" className="muted">
            {t('sortNote')}
          </span>
        </div>
      )}
      {screen === 'offline' && (
        <StatusLine tone="warning" icon="wifi">
          {t('offline')}
        </StatusLine>
      )}
      {rescore?.running && (
        <StatusLine tone="neutral" busy action={{ label: t('rescore.stop'), onClick: stopRescore }}>
          {t('rescore.line', { title: rescore.title, done: rescore.done, total: rescore.total })}
        </StatusLine>
      )}
      {rescore?.failed && (
        <StatusLine tone="warning" action={{ label: t('common:retry'), onClick: retryRescore }}>
          {t('rescore.failed', { done: rescore.done, total: rescore.total })}
        </StatusLine>
      )}
      {q.isSuccess && freshToday > 0 && filter === 'fresh' && (
        <StatusLine tone="info" icon="mail">
          {t('autosearch', { n: freshToday })}
        </StatusLine>
      )}
      <QueryView
        q={q}
        skeleton={
          <Card gap={0}>
            <SkeletonRows n={6} />
          </Card>
        }
        empty={
          <Card>
            <Empty
              icon="bag"
              title={t('empty.title')}
              text={t('empty.text')}
              actions={
                <>
                  <Button size="md" onClick={() => setSearch({ add: true })}>
                    {t('empty.paste')}
                  </Button>
                  <Button size="md" kind="ghost" to="/profile/autosearch">
                    {t('empty.autosearch')}
                  </Button>
                </>
              }
            />
          </Card>
        }
      >
        {(list) => {
          const shown = filterVacancies(list, filter, preparing, profile);
          if (shown.length === 0) {
            const name = t(`filters.${filter}`);
            return (
              <Card>
                <Empty
                  icon="search"
                  title={t('filterEmpty.title', { name })}
                  text={t('filterEmpty.text')}
                  actions={
                    <Button size="md" kind="ghost" onClick={() => setSearch({ filter: undefined })}>
                      {t('filterEmpty.reset')}
                    </Button>
                  }
                />
              </Card>
            );
          }
          const hiddenN = list.filter((v) => !v.applicationId && excluded(v, profile)).length;
          const rows = (
            <Card gap={0}>
              <div role="list">
                {shown.map((v, i) => (
                  <div role="listitem" key={v.id}>
                    <VacancyRow v={v} last={i === shown.length - 1} />
                  </div>
                ))}
              </div>
            </Card>
          );
          return hiddenN ? (
            <>
              {rows}
              <StatusLine
                tone="neutral"
                icon="eyeOff"
                action={{ label: t('excluded.edit'), to: '/settings/profile' }}
              >
                {t('excluded.line', { count: hiddenN })}
              </StatusLine>
            </>
          ) : (
            rows
          );
        }}
      </QueryView>
      <AddVacancyDialog
        open={!!search.add}
        initial={search.url}
        onClose={() => setSearch({ add: undefined, url: undefined })}
      />
    </div>
  );
}

function VacancyRow({ v, last }: { v: Vacancy; last: boolean }) {
  const { t } = useT('vacancies');
  const f = useFormat();
  const save = useSaveVacancy();
  const hide = useHideVacancy();
  const critical = v.gaps.find((g) => g.critical);
  return (
    <ListRow
      to={`/vacancies/${v.id}`}
      left={<Avatar name={v.company} />}
      title={v.title}
      sub={`${v.company} · ${placeLine(v, t, f)}`}
      last={last}
      tags={
        (isFresh(v) || v.closed || critical) && (
          <>
            {isFresh(v) && <Badge variant="info">{t('tags.fresh')}</Badge>}
            {v.closed && <Badge variant="gray">{t('tags.closed')}</Badge>}
            {critical && !v.closed && <Badge variant="warning">{t('tags.critical')}</Badge>}
          </>
        )
      }
      right={
        <>
          <Score value={v.closed ? null : v.score} approx={v.quick} />
          {v.closed ? (
            <Button kind="ghost" to="/vacancies" className="cb-row-action">
              {t('similar')}
            </Button>
          ) : (
            <Button kind="ghost" to={`/adapt/${v.id}`} className="cb-row-action">
              {t('prepare')}
            </Button>
          )}
          <DotsMenu
            label={t('menu.label', { title: v.title })}
            items={[
              {
                label: v.saved ? t('menu.unsave') : t('menu.save'),
                onSelect: () =>
                  save.mutate(
                    { id: v.id, saved: !v.saved },
                    { onSuccess: () => toast(t('saved', { title: v.title })) },
                  ),
              },
              {
                label: t('menu.hide'),
                onSelect: () =>
                  hide.mutate(
                    { id: v.id, hidden: true },
                    {
                      onSuccess: () =>
                        toast(t('hidden', { title: v.title }), {
                          icon: 'eyeOff',
                          action: {
                            label: t('common:undo'),
                            onClick: () => hide.mutate({ id: v.id, hidden: false }),
                          },
                        }),
                    },
                  ),
              },
            ]}
          />
        </>
      }
    />
  );
}
