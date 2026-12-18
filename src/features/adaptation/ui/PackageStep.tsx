import { useMemo, useState } from 'react';
import { Navigate, useNavigate, useSearch } from '@tanstack/react-router';
import {
  Button,
  Card,
  ErrorLine,
  Hint,
  InfoRow,
  Modal,
  StatusLine,
  TabList,
  TabPanel,
  Tabs,
  toast,
} from '@/shared/ui';
import { useT } from '@/shared/i18n';
import { useFormat } from '@/shared/lib/intl';
import { copyText } from '@/features/events/model/calendar';
import type { Resume, Vacancy } from '@/shared/model/types';
import { saveSession } from '../model/store';
import type { Edit, Session } from '../model/store';
import { useExtension } from '@/features/extension/model/presence';
import { rephrase } from '../model/generate';
import type { CoverLink } from '../model/generate';
import { Flow } from './Flow';
import { ExportDialog } from './ExportDialog';
import { ResumeDoc } from './ResumeDoc';
import { packageTexts, tellHint } from '../model/package';

type Tab = 'cv' | 'cover' | 'hh' | 'qa' | 'msg';

export function PackageStep() {
  const navigate = useNavigate();
  const search = useSearch({ strict: false }) as { export?: boolean; state?: string };
  const { t } = useT('adaptation');
  return (
    <Flow
      step={2}
      renderActions={({ v }) => (
        <Button
          size="md"
          icon="download"
          onClick={() => {
            void navigate({
              to: `/adapt/${v.id}/package`,
              search: { export: true },
              resetScroll: false,
            });
          }}
        >
          {t('pkg.take')}
        </Button>
      )}
    >
      {(d) =>
        d.s.generatedAt ? (
          <>
            <Package {...d} closed={search.state === 'closed' || Boolean(d.v.closed)} />
            <ExportDialog
              open={Boolean(search.export)}
              v={d.v}
              r={d.r}
              s={d.s}
              onClose={() => {
                void navigate({
                  to: `/adapt/${d.v.id}/package`,
                  search: {},
                  replace: true,
                  resetScroll: false,
                });
              }}
            />
          </>
        ) : (
          <Navigate to={`/adapt/${d.v.id}/generate`} replace />
        )
      }
    </Flow>
  );
}

function Package({ v, r, s, closed }: { v: Vacancy; r: Resume; s: Session; closed: boolean }) {
  const { t } = useT('adaptation');
  const f = useFormat();
  const [tab, setTab] = useState<Tab>('cv');
  const [i, setI] = useState(0);
  const [anotherFailed, setAnotherFailed] = useState(false);
  const [rewording, setRewording] = useState(false);
  const edits = s.edits;
  const e = edits[i];
  const texts = useMemo(() => packageTexts(v, r, s, { t, list: f.list }), [v, r, s, t, f.list]);
  const [droppedOpen, setDroppedOpen] = useState(false);
  const insert = useExtension().has('insert') && Boolean(v.url);
  const dropped = s.dropped ?? [];

  const setEdit = (next: Edit) =>
    saveSession({ ...s, edits: edits.map((x) => (x.id === next.id ? next : x)) });
  const another = async () => {
    setAnotherFailed(false);
    setRewording(true);
    try {
      const next = await rephrase(e, v, r, s);
      if (next) {
        setEdit(next);
      } else {
        setAnotherFailed(true);
      }
    } catch {
      setAnotherFailed(true);
    } finally {
      setRewording(false);
    }
  };
  const sourceText = (x: Edit) =>
    x.source === 'answer'
      ? t('pkg.source.answer', { q: t('q.title', { gap: x.sourceNote }) })
      : t('pkg.source.resume', { where: x.sourceNote });

  return (
    <>
      {s.ahead && (
        <StatusLine
          tone="info"
          icon="info"
          action={{ label: t('pkg.aheadAction'), to: `/adapt/${v.id}/questions` }}
        >
          {t('pkg.ahead')}
        </StatusLine>
      )}
      {closed && (
        <StatusLine tone="warning" action={{ label: t('vacancies:similar'), to: '/vacancies' }}>
          {t('pkg.closed', { company: v.company })}
        </StatusLine>
      )}
      <Tabs<Tab> value={tab} onChange={(next) => setTab(next)}>
        <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
          <TabList<Tab>
            label={t('pkg.tabs.label')}
            items={(['cv', 'cover', 'hh', 'qa', 'msg'] as const).map((k) => ({
              value: k,
              label: t(`pkg.tabs.${k}`),
            }))}
          />
          <span data-text-style="body-sm" className="muted row" style={{ gap: 4 }}>
            {t('pkg.honesty', { count: edits.length })}
            {dropped.length > 0 && (
              <Button kind="transparent" onClick={() => setDroppedOpen(true)}>
                {t('pkg.dropped.link', { count: dropped.length })}
              </Button>
            )}
          </span>
        </div>
        <TabPanel value="cv" className="split">
          <ResumeDoc
            r={r}
            edits={edits}
            current={e?.id}
            onPick={(id) => setI(edits.findIndex((x) => x.id === id))}
          />
          {e && (
            <Card gap={16}>
              {anotherFailed && (
                <ErrorLine
                  text={t('pkg.anotherFail')}
                  onRetry={() => {
                    void another();
                  }}
                />
              )}
              <div className="row">
                <span data-text-style="label" style={{ flex: 1 }} aria-live="polite">
                  {t('pkg.edit', { n: i + 1, total: edits.length })}
                </span>
                <Hint label={t('pkg.prev')}>
                  <Button
                    kind="transparent"
                    square
                    icon="back"
                    aria-label={t('pkg.prev')}
                    disabled={i === 0}
                    onClick={() => setI(i - 1)}
                  />
                </Hint>
                <Hint label={t('pkg.next')}>
                  <Button
                    kind="transparent"
                    square
                    icon="chev"
                    aria-label={t('pkg.next')}
                    disabled={i === edits.length - 1}
                    onClick={() => setI(i + 1)}
                  />
                </Hint>
              </div>
              <div>
                <div data-text-style="body-sm" className="muted">
                  {t('pkg.before')}
                </div>
                <div
                  data-text-style="body"
                  className="muted"
                  style={{ textDecoration: e.before ? 'line-through' : undefined }}
                >
                  {e.before || t('pkg.added')}
                </div>
              </div>
              <div>
                <div data-text-style="body-sm" className="muted">
                  {t('pkg.after')}
                </div>
                <div data-text-style="body">{e.after}</div>
              </div>
              <div>
                <InfoRow icon="info" title={t('pkg.from')} text={sourceText(e)} />
                <InfoRow icon="chat" title={t('pkg.tell.title')} text={tellHint(e, t)} last />
              </div>
              <div className="row-wrap">
                <Button
                  icon="check"
                  kind={e.state === 'kept' ? 'ghost' : 'primary'}
                  onClick={() => {
                    setEdit({ ...e, state: 'kept' });
                    toast(t('pkg.kept'));
                    if (i < edits.length - 1) {
                      setI(i + 1);
                    }
                  }}
                >
                  {t('pkg.keep')}
                </Button>
                <Button
                  kind="ghost"
                  disabled={e.state === 'reverted'}
                  onClick={() => {
                    setEdit({ ...e, state: 'reverted' });
                    toast(t('pkg.reverted'), {
                      action: {
                        label: t('common:undo'),
                        onClick: () => setEdit({ ...e, state: 'pending' }),
                      },
                    });
                  }}
                >
                  {t('pkg.revert')}
                </Button>
                <Button
                  kind="transparent"
                  icon="refresh"
                  loading={rewording}
                  disabled={e.section === 'skills'}
                  onClick={() => {
                    void another();
                  }}
                >
                  {t('pkg.another')}
                </Button>
              </div>
            </Card>
          )}
        </TabPanel>
        <TabPanel value="cover" className="stack-24">
          {texts.thin && (
            <StatusLine
              tone="warning"
              action={{ label: t('pkg.thinAction'), to: `/adapt/${v.id}/questions` }}
            >
              {t('pkg.thin')}
            </StatusLine>
          )}
          <div className="split">
            <Card tint="white" gap={16}>
              <p data-text-style="body" className="cb-pre">
                {texts.cover}
              </p>
              <div className="row">
                <CopyBtn text={texts.cover} />
              </div>
              {insert && (
                <p data-text-style="body-sm" className="muted">
                  {t('pkg.coverInsert')}
                </p>
              )}
            </Card>
            <CoverMap links={texts.links} />
          </div>
        </TabPanel>
        <TabPanel value="hh" className="split split-even">
          <Card title={t('pkg.hhAbout')} gap={12} aside={<CopyBtn text={texts.about} />}>
            <p data-text-style="body">{texts.about}</p>
          </Card>
          <Card
            title={t('pkg.hhSkills')}
            gap={12}
            aside={<CopyBtn text={texts.skills.join(', ')} />}
          >
            <p data-text-style="body">{texts.skills.join(', ')}</p>
          </Card>
        </TabPanel>
        <TabPanel value="msg">
          <Card tint="white" gap={12}>
            <p data-text-style="body-sm" className="muted">
              {t('pkg.msgNote')}
            </p>
            <p data-text-style="body" className="cb-pre">
              {texts.message}
            </p>
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <CopyBtn text={texts.message} />
              <span data-text-style="body-sm" className="muted">
                {t('pkg.chars', { count: texts.message.length })}
              </span>
            </div>
          </Card>
        </TabPanel>
        <TabPanel value="qa" className="stack-24">
          {texts.qa.map((x) => (
            <Card key={x.q} title={x.q} gap={12} aside={<CopyBtn text={x.a} />}>
              <p data-text-style="body">{x.a}</p>
            </Card>
          ))}
        </TabPanel>
      </Tabs>
      <p data-text-style="body-sm" className="muted">
        {t('pkg.note')}
      </p>
      <Modal
        open={droppedOpen}
        onClose={() => setDroppedOpen(false)}
        title={t('pkg.dropped.title')}
        width={560}
        footer={
          <Button size="md" onClick={() => setDroppedOpen(false)}>
            {t('common:close')}
          </Button>
        }
      >
        <p data-text-style="body" className="muted">
          {t('pkg.dropped.text')}
        </p>
        {dropped.map((d) => (
          <div key={d.after} className="stack-8">
            <blockquote data-text-style="body" className="cb-quote">
              {d.after}
            </blockquote>
            <ul data-text-style="body-sm" className="prose-list">
              {d.issues.map((x) => (
                <li key={x.word}>{t(`pkg.dropped.issue.${x.kind}`, { word: x.word })}</li>
              ))}
            </ul>
          </div>
        ))}
      </Modal>
    </>
  );
}

function CoverMap({ links }: { links: CoverLink[] }) {
  const { t } = useT('adaptation');
  const icon = { resume: 'doc', answer: 'chat', skills: 'alert', none: 'close' } as const;
  return (
    <Card title={t('pkg.map.title')} gap={8}>
      <div>
        {links.map((l, i) => (
          <InfoRow
            key={l.req}
            icon={icon[l.source]}
            title={l.req}
            last={i === links.length - 1}
            text={l.fact ? `${l.fact}${l.where ? ` · ${l.where}` : ''}` : t(`pkg.map.${l.source}`)}
          />
        ))}
      </div>
    </Card>
  );
}

function CopyBtn({ text }: { text: string }) {
  const { t } = useT('adaptation');
  return (
    <Button
      kind="ghost"
      icon="copy"
      onClick={async () => {
        if (await copyText(text)) {
          toast(t('pkg.copied'), { icon: 'copy' });
        }
      }}
    >
      {t('pkg.copy')}
    </Button>
  );
}
