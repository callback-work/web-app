import { useState } from 'react';
import {
  Button,
  Card,
  Empty,
  Modal,
  NavList,
  NavRow,
  PageHeader,
  StatusLine,
  toast,
} from '@/shared/ui';
import type { IconName } from '@/shared/ui';
import { useT } from '@/shared/i18n';
import { useFormat } from '@/shared/lib/intl';
import { useDemo } from '@/shared/lib/demo';
import { useOutbox } from '../model/outbox';
import type { OutEntry, OutKind } from '../model/outbox';

const ICON: Record<OutKind, IconName> = {
  analyze: 'cpu',
  resume: 'cpu',
  skills: 'cpu',
  adapt: 'cpu',
  mail: 'cpu',
  mailCheck: 'mail',
  corrections: 'flag',
  license: 'card',
};

export function LogPage() {
  const { t } = useT('privacy');
  const f = useFormat();
  const screen = useDemo((s) => s.screen);
  const all = useOutbox((s) => s.list);
  const items = screen === 'empty' ? [] : all.toSorted((x, y) => y.at.localeCompare(x.at));
  const [open, setOpen] = useState<OutEntry | null>(null);
  const days = [...new Set(items.map((i) => new Date(i.at).toDateString()))].map((d) => ({
    d,
    list: items.filter((i) => new Date(i.at).toDateString() === d),
  }));
  const to = (e: OutEntry) =>
    [e.to.name, e.to.model].filter(Boolean).join(' · ') +
    (e.to.via ? `, ${t(`log.via.${e.to.via}`)}` : '');
  return (
    <div className="stack-24">
      <PageHeader title={t('log.title')} back="/settings/privacy" sub={t('log.sub')} />
      {items.length === 0 ? (
        <Card>
          <Empty icon="list" title={t('log.empty.title')} text={t('log.empty.text')} />
        </Card>
      ) : (
        days.map(({ d, list }, k) => (
          <section key={d} aria-labelledby={`log-${k}`} className="stack-8">
            <h2 id={`log-${k}`} data-text-style="label" className="muted">
              {f.cap(f.relDays(list[0].at))}
            </h2>
            <Card gap={0}>
              <NavList>
                {list.map((i, n) => (
                  <NavRow
                    key={i.id}
                    onClick={() => setOpen(i)}
                    icon={ICON[i.kind]}
                    title={t(`log.kind.${i.kind}`, i.vars ?? {})}
                    sub={to(i)}
                    meta={<span data-text-style="body-sm">{f.time(i.at)}</span>}
                    last={n === list.length - 1}
                  />
                ))}
              </NavList>
            </Card>
          </section>
        ))
      )}
      <Modal
        open={open !== null}
        onClose={() => setOpen(null)}
        title={open ? t(`log.kind.${open.kind}`, open.vars ?? {}) : ''}
        sub={open ? `${to(open)} · ${f.dayTime(open.at)}` : undefined}
        width={560}
        footer={
          <>
            <Button
              kind="ghost"
              size="md"
              onClick={() => {
                setOpen(null);
                toast(t('log.reported'), { icon: 'flag' });
              }}
            >
              {t('log.personal')}
            </Button>
            <Button size="md" onClick={() => setOpen(null)}>
              {t('common:close')}
            </Button>
          </>
        }
      >
        {open && (
          <>
            <span data-text-style="label">{t('log.sent')}</span>
            <blockquote data-text-style="body" className="cb-quote">
              {open.sent}
            </blockquote>
            {open.removed.length > 0 ? (
              <StatusLine tone="success" icon="eyeOff">
                {t('log.removed', { list: f.list(open.removed.map((r) => t(`log.what.${r}`))) })}
              </StatusLine>
            ) : (
              <p data-text-style="body-sm" className="muted">
                {t('log.nothingPersonal')}
              </p>
            )}
          </>
        )}
      </Modal>
    </div>
  );
}
