import { useState } from 'react';
import { useNavigate } from '@tanstack/react-router';
import {
  Avatar,
  Button,
  Card,
  ComboField,
  Empty,
  ListRow,
  Modal,
  PageHeader,
  RadioRows,
  StageBadge,
} from '@/shared/ui';
import { useT } from '@/shared/i18n';
import { useFormat } from '@/shared/lib/intl';
import { ProGate } from '@/features/billing/ui/ProGate';
import { useVacancies } from '@/features/vacancies/model/useVacancies';
import { useApplications } from '@/features/tracker/model/useTracker';
import { companyPath } from '@/features/company/model/company';
import { useSuggest } from '@/features/vacancies/model/suggest';
import { addTarget, isDue, useTargets } from '../model/targets';
import type { Target, Tier } from '../model/targets';

const TIERS: Tier[] = ['dream', 'good', 'backup'];

export function TargetsPage() {
  const { t } = useT('targets');
  const targets = useTargets();
  const vacancies = useVacancies().data ?? [];
  const [add, setAdd] = useState<string | null>(null);
  const due = targets.filter((x) => isDue(x)).length;
  const known = new Set(targets.map((x) => x.company.toLowerCase()));
  const suggest = [
    ...new Map(
      vacancies
        .filter((v) => !v.hidden && v.score >= 70 && !known.has(v.company.toLowerCase()))
        .toSorted((a, b) => b.score - a.score)
        .map((v) => [v.company, v]),
    ).values(),
  ].slice(0, 4);
  return (
    <div className="stack-24">
      <PageHeader
        title={t('title')}
        sub={
          targets.length > 0
            ? t('sub', { count: targets.length }) + (due ? ` · ${t('dueSub', { count: due })}` : '')
            : t('subEmpty')
        }
        actions={
          <Button size="md" icon="plus" onClick={() => setAdd('')}>
            {t('add')}
          </Button>
        }
      />
      <ProGate feature="targets">
        {targets.length === 0 && (
          <Card>
            <Empty
              icon="star"
              title={t('empty.title')}
              text={t('empty.text')}
              actions={
                <Button size="md" onClick={() => setAdd('')}>
                  {t('add')}
                </Button>
              }
            />
          </Card>
        )}
        {TIERS.map((tier) => {
          const list = targets.filter((x) => x.tier === tier);
          return (
            list.length > 0 && (
              <Card
                key={tier}
                title={t(`tier.${tier}`)}
                gap={4}
                aside={
                  <span data-text-style="body-sm" className="muted">
                    {t(`tierHint.${tier}`)}
                  </span>
                }
              >
                <div>
                  {list.map((x, i) => (
                    <TargetRow key={x.id} x={x} last={i === list.length - 1} />
                  ))}
                </div>
              </Card>
            )
          );
        })}
        {suggest.length > 0 && (
          <Card
            title={t('suggest.title')}
            gap={4}
            aside={
              <span data-text-style="body-sm" className="muted">
                {t('suggest.hint')}
              </span>
            }
          >
            <div>
              {suggest.map((v, i) => (
                <ListRow
                  key={v.company}
                  left={<Avatar name={v.company} />}
                  title={v.company}
                  sub={t('suggest.why', { title: v.title, score: v.score })}
                  right={
                    <Button kind="ghost" icon="plus" onClick={() => setAdd(v.company)}>
                      {t('suggest.add')}
                    </Button>
                  }
                  last={i === suggest.length - 1}
                />
              ))}
            </div>
          </Card>
        )}
      </ProGate>
      {add !== null && <AddDialog company={add} onClose={() => setAdd(null)} />}
    </div>
  );
}

function TargetRow({ x, last }: { x: Target; last: boolean }) {
  const { t } = useT('targets');
  const f = useFormat();
  const vacancies = (useVacancies().data ?? []).filter((v) => v.company === x.company && !v.hidden);
  const app = (useApplications().data ?? []).find((a) => a.company === x.company && !a.archived);
  const written = x.people.filter((p) => p.writtenAt).length;
  const sub = [
    vacancies.length > 0 ? t('row.jobs', { count: vacancies.length }) : t('row.noJobs'),
    x.people.length > 0
      ? t('row.people', { count: x.people.length }) +
        (written ? ` · ${t('row.written', { count: written })}` : '')
      : t('row.noPeople'),
    x.nextAt && (isDue(x) ? t('row.due') : t('row.next', { when: f.relDays(x.nextAt) })),
  ]
    .filter(Boolean)
    .join(' · ');
  return (
    <ListRow
      to={companyPath(x.company)}
      left={<Avatar name={x.company} />}
      title={x.company}
      sub={sub}
      last={last}
      right={app ? <StageBadge status={app.status} /> : undefined}
    />
  );
}

function AddDialog({ company, onClose }: { company: string; onClose: () => void }) {
  const { t } = useT('targets');
  const navigate = useNavigate();
  const [name, setName] = useState(company);
  const targets = useTargets();
  const suggest = useSuggest();
  const [tier, setTier] = useState<Tier>('good');
  const onSave = () => {
    if (!name.trim()) {
      return;
    }
    const x = addTarget(name, tier);
    onClose();
    void navigate({ to: companyPath(x.company) });
  };
  return (
    <Modal
      open
      onClose={onClose}
      title={t('addTitle')}
      width={480}
      footer={
        <>
          <Button kind="ghost" size="md" onClick={onClose}>
            {t('common:cancel')}
          </Button>
          <Button size="md" disabled={!name.trim()} onClick={onSave}>
            {t('add')}
          </Button>
        </>
      }
    >
      <ComboField
        label={t('company')}
        value={name}
        onChange={(v) => setName(v)}
        options={suggest.companies.filter((c) => !targets.some((x) => x.company === c))}
        autoFocus
        autoComplete="off"
      />
      <RadioRows<Tier>
        label={t('tierLabel')}
        value={tier}
        onChange={(v) => setTier(v)}
        items={TIERS.map((k) => ({ value: k, title: t(`tier.${k}`), text: t(`tierHint.${k}`) }))}
      />
    </Modal>
  );
}
