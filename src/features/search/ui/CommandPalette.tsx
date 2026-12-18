import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { Dialog, DialogContent } from '@/shared/ui/vega';
import { Button, Icon, Kbd, StageBadge, useReleaseScroll } from '@/shared/ui';
import type { IconName } from '@/shared/ui';
import { useT } from '@/shared/i18n';
import { useApplications } from '@/features/tracker/model/useTracker';
import { query } from '@/shared/api/client';
import { db } from '@/shared/api/db';
import type { AppStatus } from '@/shared/model/types';

import { companyPath } from '@/features/company/model/company';

const PAGE_ICON: Partial<Record<string, IconName>> = {
  help: 'help',
  settings: 'settings',
  targets: 'star',
  memory: 'memory',
};
interface Item {
  id: string;
  group: 'actions' | 'pages' | 'companies' | 'applications' | 'vacancies';
  label: string;
  sub?: string;
  icon: IconName;
  to: string;
  search?: Record<string, unknown>;
  status?: AppStatus;
}

export function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useT('search');
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [active, setActive] = useState(0);
  const listId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const apps = useApplications();
  const vacs = useQuery({
    queryKey: ['vacancies'],
    queryFn: async () => query(() => db.vacancies.filter((v) => !v.hidden), { empty: () => [] }),
    enabled: open,
  });

  const all: Item[] = useMemo(
    () => [
      {
        id: 'a1',
        group: 'actions',
        label: t('actions.addVacancy'),
        icon: 'plus',
        to: '/vacancies',
        search: { add: true },
      },
      {
        id: 'a2',
        group: 'actions',
        label: t('actions.addApplication'),
        icon: 'plus',
        to: '/tracker',
        search: { add: true },
      },
      {
        id: 'a3',
        group: 'actions',
        label: t('actions.addResume'),
        icon: 'upload',
        to: '/resumes',
        search: { add: true },
      },
      {
        id: 'a4',
        group: 'actions',
        label: t('actions.pause'),
        icon: 'pause',
        to: '/today',
        search: { pause: true },
      },
      { id: 'a5', group: 'actions', label: t('actions.week'), icon: 'chart', to: '/week' },
      {
        id: 'a6',
        group: 'actions',
        label: t('actions.support'),
        icon: 'chat',
        to: '/help',
        search: { support: true },
      },
      ...(
        [
          'today',
          'vacancies',
          'tracker',
          'targets',
          'resumes',
          'memory',
          'stats',
          'settings',
          'help',
        ] as const
      ).map((p): Item => ({
        id: `p-${p}`,
        group: 'pages',
        label: t(`common:nav.${p}`),
        icon: PAGE_ICON[p] ?? (p as IconName),
        to: p === 'settings' ? '/settings/mail' : `/${p}`,
      })),
      ...[
        ...new Set([
          ...(apps.data ?? []).map((a) => a.company),
          ...(vacs.data ?? []).map((v) => v.company),
        ]),
      ].map((c): Item => ({
        id: `co-${c}`,
        group: 'companies',
        label: c,
        icon: 'bag',
        to: companyPath(c),
      })),
      ...(apps.data ?? []).map((a): Item => ({
        id: `app-${a.id}`,
        group: 'applications',
        label: a.company,
        sub: a.title,
        icon: 'tracker',
        to: `/tracker/${a.id}`,
        status: a.status,
      })),
      ...(vacs.data ?? []).map((v): Item => ({
        id: `vac-${v.id}`,
        group: 'vacancies',
        label: `${v.company}: ${v.title}`,
        sub: `${v.score}`,
        icon: 'vacancies',
        to: `/vacancies/${v.id}`,
      })),
    ],
    [t, apps.data, vacs.data],
  );

  const needle = q.trim().toLowerCase();
  const items = needle
    ? all.filter((i) => `${i.label} ${i.sub ?? ''}`.toLowerCase().includes(needle))
    : all.filter((i) => i.group !== 'vacancies' && i.group !== 'companies').slice(0, 12);
  const [activeFor, setActiveFor] = useState(q);
  if (activeFor !== q) {
    setActiveFor(q);
    setActive(0);
  }
  const [wasOpen, setWasOpen] = useState(open);
  if (wasOpen !== open) {
    setWasOpen(open);
    if (open) {
      setQ('');
    }
  }
  useEffect(() => {
    if (open) {
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [open]);

  useReleaseScroll(open);
  const go = (i: Item | undefined) => {
    if (!i) {
      return;
    }
    onClose();
    void navigate({ to: i.to, search: i.search });
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((a) => Math.min(items.length - 1, a + 1));
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((a) => Math.max(0, a - 1));
    }
    if (e.key === 'Enter') {
      e.preventDefault();
      go(items[active]);
    }
  };
  useEffect(() => {
    document.getElementById(`${listId}-${active}`)?.scrollIntoView({ block: 'nearest' });
  }, [active, listId]);

  let lastGroup = '';
  return (
    <Dialog open={open} onChangeOpen={(o: boolean) => !o && onClose()}>
      <DialogContent className="cb-palette" aria-label={t('title')}>
        <div className="cb-palette-field">
          <Icon name="search" size="md" />
          <input
            ref={inputRef}
            role="combobox"
            aria-expanded="true"
            aria-controls={listId}
            aria-activedescendant={items[active] ? `${listId}-${active}` : undefined}
            aria-autocomplete="list"
            aria-label={t('placeholder')}
            placeholder={t('placeholder')}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={onKey}
            data-text-style="body"
            autoComplete="off"
            spellCheck={false}
          />
          <Kbd>Esc</Kbd>
        </div>
        <div className="sr-only" aria-live="polite">
          {t('count', { count: items.length })}
        </div>
        {items.length === 0 ? (
          <div className="cb-palette-empty">
            <div data-text-style="label-lg">{t('empty.title')}</div>
            <p data-text-style="body-sm" className="muted">
              {t('empty.text', { q })}
            </p>
            <div>
              <Button
                kind="ghost"
                icon="plus"
                to="/vacancies"
                search={{ add: true, url: q }}
                onClick={onClose}
              >
                {t('empty.add')}
              </Button>
            </div>
          </div>
        ) : (
          <ul id={listId} role="listbox" aria-label={t('title')} className="cb-palette-list">
            {items.map((it, i) => {
              const head = it.group === lastGroup ? null : (lastGroup = it.group);
              return (
                <li key={it.id} role="presentation">
                  {head && (
                    <div
                      data-text-style="label-sm"
                      className="muted cb-palette-group"
                      role="presentation"
                    >
                      {t(`groups.${head}`)}
                    </div>
                  )}
                  <div
                    id={`${listId}-${i}`}
                    role="option"
                    aria-selected={i === active}
                    className="cb-palette-item"
                    onMouseMove={() => setActive(i)}
                    onClick={() => go(it)}
                  >
                    <Icon name={it.icon} size="sm" />
                    <span data-text-style="body" className="truncate" style={{ flex: 1 }}>
                      {it.label}
                      {it.sub && <span className="muted"> · {it.sub}</span>}
                    </span>
                    {it.status && <StageBadge status={it.status} />}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        <div data-text-style="caption" className="muted cb-palette-hints" aria-hidden="true">
          {t('hints')}
        </div>
      </DialogContent>
    </Dialog>
  );
}
