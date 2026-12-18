import { useState } from 'react';
import { useNavigate, useSearch } from '@tanstack/react-router';
import { AccordionList, Button, Card, Empty, Field, PageHeader } from '@/shared/ui';
import type { IconName } from '@/shared/ui';
import { useT } from '@/shared/i18n';
import { SupportDialog } from './SupportDialog';

interface Faq {
  q: string;
  s: string;
  a: string;
}
const FAQ_ICON: IconName[] = [
  'refresh',
  'download',
  'cpu',
  'card',
  'restore',
  'bellRing',
  'eyeOff',
];

export function HelpPage() {
  const { t } = useT('help');
  const navigate = useNavigate();
  const search = useSearch({ strict: false }) as { support?: boolean; q?: string };
  const [q, setQ] = useState(search.q ?? '');
  const items = (t('items', { returnObjects: true }) as Faq[]).map((it, n) => ({
    ...it,
    icon: FAQ_ICON[n] ?? 'help',
  }));
  const needle = q.trim().toLowerCase();
  const shown = needle
    ? items.filter((i) => `${i.q} ${i.s} ${i.a}`.toLowerCase().includes(needle))
    : items;
  const setSupport = (v: boolean) => {
    void navigate({
      to: '/help',
      search: { ...search, support: v || undefined },
      replace: true,
      resetScroll: false,
    });
  };
  return (
    <div className="stack-24">
      <PageHeader
        title={t('title')}
        actions={
          <Button size="md" kind="ghost" icon="chat" onClick={() => setSupport(true)}>
            {t('support')}
          </Button>
        }
      />
      <Field
        type="search"
        aria-label={t('search')}
        placeholder={t('search')}
        value={q}
        onChange={(e) => setQ(e.target.value)}
      />
      {shown.length === 0 ? (
        <Card>
          <Empty
            icon="search"
            title={t('nothing.title')}
            text={t('nothing.text')}
            actions={
              <Button size="md" onClick={() => setSupport(true)}>
                {t('support')}
              </Button>
            }
          />
        </Card>
      ) : (
        <Card title={t('faq')} gap={6}>
          <AccordionList
            items={shown.map((i) => ({
              value: i.q,
              icon: i.icon,
              title: i.q,
              sub: i.s,
              body: <p data-text-style="body">{i.a}</p>,
            }))}
          />
        </Card>
      )}
      <SupportDialog
        open={Boolean(search.support)}
        onClose={() => setSupport(false)}
        question={shown.length === 0 ? q : ''}
      />
    </div>
  );
}
