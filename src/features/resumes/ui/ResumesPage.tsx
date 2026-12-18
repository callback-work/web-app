import { useMemo, useState } from 'react';
import { useNavigate, useSearch } from '@tanstack/react-router';
import {
  Badge,
  Button,
  Card,
  DotsMenu,
  Empty,
  InfoRow,
  ListRow,
  PageHeader,
  QueryView,
  Segmented,
  SkeletonRows,
  StageBadge,
  TileIcon,
  toast,
} from '@/shared/ui';
import { useT } from '@/shared/i18n';
import { useFormat } from '@/shared/lib/intl';
import { useExtension } from '@/features/extension/model/presence';
import { buildDocx, downloadBlob } from '@/shared/lib/docx';
import { copyText } from '@/features/events/model/calendar';
import { useAdaptation } from '@/features/adaptation/model/store';
import { useVacancies } from '@/features/vacancies/model/useVacancies';
import { useApplications } from '@/features/tracker/model/useTracker';
import type { Application, Resume, Vacancy, Board } from '@/shared/model/types';
import {
  mainResume,
  useCopyResume,
  useRemoveResume,
  useRestoreResume,
  useResumes,
  useUpdateResume,
} from '../model/useResumes';
import { AddResumeDialog } from './AddResumeDialog';
import { useSheetLabels } from '../model/sheetLabels';
import { sheetOf, toDocBlocks } from '../model/sheet';
import { ProGate } from '@/features/billing/ui/ProGate';
import { useProfile } from '@/features/profile/model/store';
import { smartTips } from '../model/smartSearch';
import { SourceIcon } from '@/features/sources/ui/SourceIcon';
import { useBoardsWith } from '@/features/sources/model/sources';

const NO_VACANCIES: Vacancy[] = [];
const NO_APPS: Application[] = [];

export function ResumesPage() {
  const { t } = useT('resumes');
  const f = useFormat();
  const navigate = useNavigate();
  const search = useSearch({ strict: false }) as { add?: boolean };
  const q = useResumes();
  const sessions = useAdaptation((s) => s.sessions);
  const vacancies = useVacancies().data ?? NO_VACANCIES;
  const apps = useApplications().data ?? NO_APPS;
  const copy = useCopyResume();
  const remove = useRemoveResume();
  const restore = useRestoreResume();
  const update = useUpdateResume();
  const setAdd = (v: boolean) => {
    void navigate({
      to: '/resumes',
      search: { add: v || undefined },
      replace: true,
      resetScroll: false,
    });
  };

  const versions = useMemo(
    () =>
      Object.values(sessions).flatMap((s) => {
        const { generatedAt } = s;
        const v = generatedAt ? vacancies.find((x) => x.id === s.vacancyId) : undefined;
        if (!generatedAt || !v) {
          return [];
        }
        const app = v.applicationId ? apps.find((a) => a.id === v.applicationId) : undefined;
        return [{ s, v, app, generatedAt }];
      }),
    [sessions, vacancies, apps],
  );

  const labels = useSheetLabels();
  const docx = (r: Resume) =>
    downloadBlob(buildDocx(toDocBlocks(sheetOf(r, labels))), `${r.title}.docx`);

  return (
    <div className="stack-24">
      <PageHeader
        title={t('title')}
        actions={
          <Button size="md" icon="plus" onClick={() => setAdd(true)}>
            {t('add')}
          </Button>
        }
      />
      <QueryView
        q={q}
        skeleton={
          <Card gap={0}>
            <SkeletonRows n={4} />
          </Card>
        }
        empty={
          <Card>
            <Empty
              icon="doc"
              title={t('empty.title')}
              text={t('empty.text')}
              actions={
                <>
                  <Button size="md" onClick={() => setAdd(true)}>
                    {t('add')}
                  </Button>
                  <Button size="md" kind="ghost" onClick={() => setAdd(true)}>
                    {t('empty.story')}
                  </Button>
                </>
              }
            />
          </Card>
        }
      >
        {(list) => {
          const base = mainResume(list);
          return (
            <>
              <Card gap={0}>
                <ul className="clean-list">
                  {list.map((r, i) => (
                    <li key={r.id}>
                      <ListRow
                        to={`/resumes/${r.id}`}
                        left={<TileIcon name="doc" />}
                        title={r.title}
                        last={i === list.length - 1 && versions.length === 0}
                        sub={
                          r.main
                            ? t('baseSub', { date: f.day(r.updatedAt) })
                            : `${r.role} · ${f.day(r.updatedAt)}`
                        }
                        right={
                          <>
                            {r.main && <Badge variant="gray">{t('base')}</Badge>}
                            <Button kind="transparent" to={`/resumes/${r.id}`}>
                              {t('open')}
                            </Button>
                            <DotsMenu
                              label={t('menu.label', { title: r.title })}
                              items={[
                                {
                                  label: t('menu.copy'),
                                  onSelect: () =>
                                    copy.mutate(r.id, {
                                      onSuccess: () => toast(t('copied'), { icon: 'copy' }),
                                    }),
                                },
                                { label: t('menu.pdf'), onSelect: () => docx(r) },
                                {
                                  label: t('relocate.entry'),
                                  onSelect: () => {
                                    void navigate({ to: `/resumes/${r.id}/relocate` });
                                  },
                                },
                                ...(r.main
                                  ? []
                                  : [
                                      {
                                        label: t('menu.main'),
                                        onSelect: () => {
                                          for (const x of list) {
                                            if (x.main) {
                                              update.mutate({ id: x.id, patch: { main: false } });
                                            }
                                          }
                                          update.mutate(
                                            { id: r.id, patch: { main: true } },
                                            {
                                              onSuccess: () =>
                                                toast(t('madeMain', { title: r.title })),
                                            },
                                          );
                                        },
                                      },
                                    ]),
                                {
                                  label: t('menu.remove'),
                                  danger: true,
                                  onSelect: () =>
                                    remove.mutate(r.id, {
                                      onSuccess: (x) =>
                                        toast(t('removed', { title: x.title }), {
                                          icon: 'trash',
                                          action: {
                                            label: t('common:undo'),
                                            onClick: () => restore.mutate(x),
                                          },
                                        }),
                                    }),
                                },
                              ]}
                            />
                          </>
                        }
                      />
                    </li>
                  ))}
                  {versions.map(({ s, v, app, generatedAt }, i) => {
                    const outdated = base && new Date(base.updatedAt) > new Date(generatedAt);
                    return (
                      <li key={s.vacancyId}>
                        <ListRow
                          to={`/adapt/${s.vacancyId}/package`}
                          left={<TileIcon name="doc" />}
                          title={t('versionFor', { company: v.company })}
                          last={i === versions.length - 1}
                          sub={`${t('versionSub', {
                            title: v.title,
                            date: f.day(generatedAt),
                          })} · ${app ? t('applied') : t('draft')}`}
                          right={
                            <>
                              {outdated ? (
                                <Badge variant="warning">{t('outdated')}</Badge>
                              ) : app ? (
                                <StageBadge status={app.status} review={app.needsReview} />
                              ) : null}
                              <Button kind="transparent" to={`/adapt/${s.vacancyId}/package`}>
                                {t('open')}
                              </Button>
                            </>
                          }
                        />
                      </li>
                    );
                  })}
                </ul>
              </Card>
              <ProGate feature="hh" title={t('hh.title')}>
                <HhTips r={base} vacancies={vacancies} />
              </ProGate>
              {base && (
                <Card title={t('relocate.card.title')} gap={12}>
                  <p data-text-style="body" className="muted">
                    {t('relocate.card.text')}
                  </p>
                  <div className="row">
                    <Button kind="ghost" icon="globe" to={`/resumes/${base.id}/relocate`}>
                      {t('relocate.card.open')}
                    </Button>
                  </div>
                </Card>
              )}
            </>
          );
        }}
      </QueryView>
      <AddResumeDialog open={Boolean(search.add)} onClose={() => setAdd(false)} />
    </div>
  );
}

const SALARY: Board[] = ['hh', 'habr', 'superjob'];

function HhTips({ r, vacancies }: { r?: Resume; vacancies: Vacancy[] }) {
  const { t } = useT('resumes');
  const f = useFormat();
  const ext = useExtension().has('resume');
  const profile = useProfile((p) => p);
  const boards = useBoardsWith('tips');
  const [picked, setPicked] = useState<Board>();
  const board = boards.find((b) => b.id === picked) ?? boards[0];
  const s = useMemo(() => (r ? smartTips(vacancies, r, profile) : null), [r, vacancies, profile]);
  if (!board) {
    return (
      <Card title={t('hh.title')}>
        <Empty
          icon="puzzle"
          title={t('hh.noBoards.title')}
          text={t('hh.noBoards.text')}
          actions={
            <Button size="md" to="/settings/sources">
              {t('hh.noBoards.open')}
            </Button>
          }
        />
      </Card>
    );
  }
  const site = t(`common:source.${board.id}`);
  const switcher = boards.length > 1 && (
    <Segmented<Board>
      label={t('hh.board')}
      value={board.id}
      onChange={(next) => setPicked(next)}
      items={boards.map((b) => ({ value: b.id, label: t(`common:source.${b.id}`) }))}
    />
  );
  if (!ext || !r || !s) {
    return (
      <Card title={t('hh.title')} gap={12}>
        {switcher}
        <Empty
          icon="globe"
          title={t('hh.none.title', { site })}
          text={t('hh.none.text', { site })}
          actions={
            <>
              <Button size="md" icon="puzzle" to="/extension">
                {t('hh.none.ext')}
              </Button>
              <Button size="md" kind="ghost" to="/resumes" search={{ add: true }}>
                {t('hh.none.file')}
              </Button>
            </>
          }
        />
      </Card>
    );
  }
  const tips = [
    ...(s.title
      ? [
          {
            t: t('hh.tip.title'),
            s: t('hh.tip.titleText', {
              now: s.title.now,
              top: s.title.top,
              n: s.title.n,
              total: s.targets,
              site,
            }),
            copy: s.title.top,
          },
        ]
      : []),
    ...(s.add.length > 0
      ? [
          {
            t: t('hh.tip.skills'),
            s: t('hh.tip.skillsText', {
              list: f.list(s.add.map((a) => a.skill)),
              fact: s.add[0].fact,
            }),
            copy: s.add.map((a) => a.skill).join(', '),
          },
        ]
      : []),
    ...(s.salary && SALARY.includes(board.id)
      ? [
          {
            t: t('hh.tip.salary'),
            s: t('hh.tip.salaryText', { salary: f.number(s.salary) }),
            copy: String(s.salary),
          },
        ]
      : []),
  ];
  return (
    <Card title={t('hh.title')} gap={12}>
      {switcher}
      <div className="row">
        <SourceIcon id={board.id} />
        <p data-text-style="body-sm" className="muted" style={{ flex: 1 }}>
          {t('hh.text', { count: s.targets, site })}
        </p>
      </div>
      {tips.length > 0 ? (
        <div>
          {tips.map((x, i) => (
            <InfoRow
              key={x.t}
              icon="edit"
              title={x.t}
              text={x.s}
              last={i === tips.length - 1}
              right={
                <Button
                  kind="ghost"
                  icon="copy"
                  onClick={async () => {
                    if (await copyText(x.copy)) {
                      toast(t('common:copied'), { icon: 'copy' });
                    }
                  }}
                >
                  {t('hh.copyEdit')}
                </Button>
              }
            />
          ))}
        </div>
      ) : (
        <p data-text-style="body">{t('hh.allGood')}</p>
      )}
      {s.missing.length > 0 && (
        <p data-text-style="body-sm" className="muted">
          {t('hh.missing', { list: f.list(s.missing.map((m) => `${m.skill} (${m.n})`)) })}
        </p>
      )}
      {tips.length > 0 && (
        <div className="row">
          <Button
            kind="ghost"
            icon="check"
            onClick={() => toast(t('hh.doneToast', { site }), { tone: 'success' })}
          >
            {t('hh.done')}
          </Button>
        </div>
      )}
    </Card>
  );
}
