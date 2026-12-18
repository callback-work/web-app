import type { TFunction } from 'i18next';
import { Avatar, DotsMenu, ListRow, StageBadge } from '@/shared/ui';
import { useFormat } from '@/shared/lib/intl';
import type { Format } from '@/shared/lib/intl';
import { useT } from '@/shared/i18n';
import type { Application } from '../types';
import {
  firstSent,
  lastEvent,
  nextKind,
  silenceDays,
  useArchive,
  useRemove,
} from '../model/useTracker';

export function nextText(a: Application, t: TFunction, f: Format): string {
  if (a.status === 'saved') {
    return t('tracker:next.saved');
  }
  const k = nextKind(a);
  switch (k) {
    case 'choose_time': {
      return t('tracker:next.choose_time', {
        options: f.list((a.interview?.options ?? []).map((o) => f.day(o))),
      });
    }
    case 'test': {
      return t('tracker:next.test', { date: f.day(a.testTask?.due ?? a.next?.due ?? '') });
    }
    case 'confirm_reject': {
      return t('tracker:next.confirm_reject');
    }
    case 'prepare': {
      return t('tracker:next.prepare', { date: f.dayTime(a.interview?.at ?? a.next?.due ?? '') });
    }
    case 'remind': {
      return t('tracker:next.remind', { days: t('common:days', { count: silenceDays(a) }) });
    }
    case 'offer': {
      return t('tracker:next.offer');
    }
    default: {
      return t('tracker:next.wait');
    }
  }
}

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
              firstSent(a)
                ? t('since', { date: f.day(firstSent(a)!) })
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
