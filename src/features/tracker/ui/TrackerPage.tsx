import { useMemo, useState } from 'react';
import { useNavigate, useSearch } from '@tanstack/react-router';
import {
  Avatar,
  Badge,
  Button,
  Card,
  Empty,
  Field,
  ListRow,
  PageHeader,
  QueryView,
  SkeletonRows,
  StageBadge,
  StatusLine,
  TabList,
  TabPanel,
  Tabs,
} from '@/shared/ui';
import { useT } from '@/shared/i18n';
import { useFormat } from '@/shared/lib/intl';
import { useMail } from '@/features/mail/model/store';
import type { Application, GroupId, TrackerTab } from '../types';
import { FREE_MAIL_LIMIT, useIsPro } from '@/features/billing/model/plan';
import { groupApplications, lastEvent, useApplications, wasSent } from '../model/useTracker';
import { ApplicationRow } from './ApplicationRow';
import { StatusDialog } from './StatusDialog';
import { AddApplicationDialog } from './AddApplicationDialog';

const GROUPS: GroupId[] = ['attention', 'interviews', 'waiting', 'saved'];

export function TrackerPage() {
  const { t } = useT('tracker');
  const search = useSearch({ strict: false }) as { tab?: TrackerTab; add?: boolean };
  const navigate = useNavigate();
  const tab: TrackerTab = search.tab === 'archive' ? 'archive' : 'active';
  const [q, setQ] = useState('');
  const [statusFor, setStatusFor] = useState<Application | null>(null);
  const addOpen = Boolean(search.add);
  const setAdd = (v: boolean) => {
    void navigate({
      to: '/tracker',
      search: { ...search, add: v || undefined },
      replace: true,
      resetScroll: false,
    });
  };
  const mail = useMail((s) => s.status);
  const pro = useIsPro();
  const apps = useApplications();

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
      <Tabs<TrackerTab>
        value={tab}
        onChange={(v) => {
          void navigate({
            to: '/tracker',
            search: { tab: v === 'archive' ? 'archive' : undefined },
            resetScroll: false,
          });
        }}
      >
        <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
          <TabList<TrackerTab>
            label={t('tabs.label')}
            items={[
              { value: 'active', label: t('tabs.active') },
              { value: 'archive', label: t('tabs.archive') },
            ]}
          />
          <div style={{ flex: '1 1 260px', maxWidth: 360 }}>
            <Field
              type="search"
              aria-label={t('search')}
              placeholder={t('search')}
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
        </div>
        {mail === 'connected' && !pro && <MailLimitLine apps={apps.data ?? []} />}
        {mail === 'none' && (
          <StatusLine
            tone="warning"
            icon="mail"
            action={{ label: t('connectMail'), to: '/mail/connect' }}
          >
            {t('mailNone')}
          </StatusLine>
        )}

        <TabPanel value="active">
          <QueryView
            q={apps}
            skeleton={
              <div className="stack-24">
                <Card title={t('groups.attention')}>
                  <SkeletonRows n={3} />
                </Card>
                <Card title={t('groups.waiting')}>
                  <SkeletonRows n={4} />
                </Card>
              </div>
            }
            isEmpty={(d) => d.filter((a) => !a.archived).length === 0}
            empty={
              <Card>
                <Empty
                  icon="list"
                  title={t('empty.title')}
                  text={t('empty.text')}
                  actions={
                    <>
                      <Button size="md" to="/mail/connect">
                        {t('empty.mail')}
                      </Button>
                      <Button size="md" kind="ghost" to="/vacancies" search={{ add: true }}>
                        {t('empty.vacancy')}
                      </Button>
                      <Button size="md" kind="transparent" onClick={() => setAdd(true)}>
                        {t('add')}
                      </Button>
                    </>
                  }
                />
              </Card>
            }
          >
            {(data) => (
              <ActiveGroups
                apps={data}
                q={q}
                onReset={() => setQ('')}
                onStatus={(next) => setStatusFor(next)}
              />
            )}
          </QueryView>
        </TabPanel>
        <TabPanel value="archive">
          <QueryView
            q={apps}
            isEmpty={(d) => d.filter((a) => a.archived).length === 0}
            empty={
              <Card>
                <Empty
                  icon="list"
                  title={t('archive.empty.title')}
                  text={t('archive.empty.text')}
                />
              </Card>
            }
          >
            {(data) => <Archive apps={data.filter((a) => a.archived && matches(a, q))} />}
          </QueryView>
        </TabPanel>
      </Tabs>
      <StatusDialog app={statusFor} onClose={() => setStatusFor(null)} />
      <AddApplicationDialog open={addOpen} onClose={() => setAdd(false)} />
    </div>
  );
}

function MailLimitLine({ apps }: { apps: Application[] }) {
  const { t } = useT('billing');
  const n = apps.filter((a) => !a.archived && wasSent(a)).length;
  if (n <= FREE_MAIL_LIMIT) {
    return null;
  }
  return (
    <StatusLine tone="info" icon="mail" action={{ label: t('gate.plans'), to: '/plans' }}>
      {t('gate.mail', { n })}
    </StatusLine>
  );
}

const matches = (a: Application, q: string) =>
  !q || `${a.company} ${a.title}`.toLowerCase().includes(q.trim().toLowerCase());

function ActiveGroups({
  apps,
  q,
  onReset,
  onStatus,
}: {
  apps: Application[];
  q: string;
  onReset: () => void;
  onStatus: (a: Application) => void;
}) {
  const { t } = useT('tracker');
  const groups = useMemo(() => groupApplications(apps.filter((a) => matches(a, q))), [apps, q]);
  const total = GROUPS.reduce((n, g) => n + groups[g].length, 0);
  if (total === 0) {
    return (
      <Card>
        <Empty
          icon="search"
          title={t('noMatch.title')}
          text={t('noMatch.text', { q })}
          actions={
            <>
              <Button size="md" kind="ghost" onClick={onReset}>
                {t('noMatch.reset')}
              </Button>
              <Button size="md" kind="transparent" to="/vacancies">
                {t('noMatch.vacancies')}
              </Button>
            </>
          }
        />
      </Card>
    );
  }
  return (
    <div className="stack-24">
      {GROUPS.filter((g) => groups[g].length).map((g) => (
        <Card
          key={g}
          title={t(`groups.${g}`)}
          gap={4}
          aside={
            <Badge variant={g === 'attention' ? 'warning' : 'neutral'}>{groups[g].length}</Badge>
          }
        >
          <div>
            {groups[g].map((a, i) => (
              <ApplicationRow
                key={a.id}
                a={a}
                last={i === groups[g].length - 1}
                onStatus={onStatus}
              />
            ))}
          </div>
        </Card>
      ))}
    </div>
  );
}

function Archive({ apps }: { apps: Application[] }) {
  const f = useFormat();
  return (
    <Card gap={4}>
      <ul className="clean-list">
        {apps.map((a, i) => (
          <li key={a.id}>
            <ListRow
              to={`/tracker/${a.id}`}
              left={<Avatar name={a.company} />}
              title={a.company}
              sub={`${a.title} · ${a.archiveNote ?? ''}`}
              last={i === apps.length - 1}
              right={
                <>
                  <StageBadge status={a.status} />
                  <span data-text-style="body-sm" className="muted">
                    {f.day(lastEvent(a)?.at ?? '')}
                  </span>
                </>
              }
            />
          </li>
        ))}
      </ul>
    </Card>
  );
}
