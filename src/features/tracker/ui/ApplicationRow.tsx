import { Avatar, DotsMenu, ListRow, StageBadge } from '@/shared/ui';
import { useFormat } from '@/shared/lib/intl';
import { useT } from '@/shared/i18n';
import type { Application } from '../types';
import { nextText } from '../model/nextText';
import { firstSent, lastEvent, useArchive, useRemove } from '../model/useTracker';

export function ApplicationRow({
  a,
  last,
  onStatus,
}: {
  a: Application;
  last?: boolean;
  onStatus?: (a: Application) => void;
}) {
  const { t } = useT('tracker');
  const f = useFormat();
  const archive = useArchive();
  const remove = useRemove();
  const ev = lastEvent(a);
  const sent = firstSent(a);
  return (
    <ListRow
      to={`/tracker/${a.id}`}
      left={<Avatar name={a.company} />}
      title={a.company}
      sub={`${a.title} · ${nextText(a, t, f)}`}
      last={last}
      right={
        <>
          <StageBadge status={a.status} review={a.needsReview} />
          <span
            data-text-style="body-sm"
            className="muted"
            title={
              sent
                ? t('since', { date: f.day(sent) })
                : t('savedOn', { date: f.day(a.history[0].at) })
            }
          >
            {ev ? f.relDays(ev.at) : ''}
          </span>
          <DotsMenu
            label={t('rowMenu', { company: a.company })}
            items={[
              ...(onStatus ? [{ label: t('menu.status'), onSelect: () => onStatus(a) }] : []),
              {
                label: a.archived ? t('menu.restore') : t('menu.archive'),
                onSelect: () => archive.mutate({ id: a.id, archived: !a.archived }),
              },
              { label: t('menu.remove'), onSelect: () => remove.mutate(a.id), danger: true },
            ]}
          />
        </>
      }
    />
  );
}
