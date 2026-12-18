import { useState } from 'react';
import {
  Avatar,
  Badge,
  Button,
  Card,
  ComboField,
  Field,
  Modal,
  SelectField,
  TextLink,
  TileIcon,
  toast,
} from '@/shared/ui';
import type { IconName } from '@/shared/ui';
import { useT } from '@/shared/i18n';
import type { Channel, ContactFrom, Person } from '@/shared/model/types';
import { useUpdateApplication } from '../model/useTracker';
import type { Application } from '../types';

const FROM: ContactFrom[] = ['board', 'mail', 'referral', 'linkedin', 'telegram', 'event', 'other'];
const CHANNELS: Array<{
  k: Exclude<Channel, 'chat'>;
  icon: IconName;
  href: (v: string) => string;
}> = [
  { k: 'email', icon: 'mail', href: (v) => `mailto:${v}` },
  { k: 'phone', icon: 'phone', href: (v) => `tel:${v.replaceAll(/[^\d+]/g, '')}` },
  { k: 'telegram', icon: 'send', href: (v) => `https://t.me/${v.replace(/^@/, '')}` },
  { k: 'linkedin', icon: 'link', href: (v) => (/^https?:/.test(v) ? v : `https://${v}`) },
];

export function personOf(a: Application): Person | undefined {
  if (a.person) {
    return a.person;
  }
  if (!a.contact) {
    return undefined;
  }
  const email = a.contact.match(/[^\s<>,;·]+@[^\s<>,;·]+/)?.[0];
  const [name, role] = a.contact
    .replace(email ?? '', '')
    .split(/[,·]/)
    .map((s) => s.trim())
    .filter(Boolean);
  return { name: name ?? a.contact, role, email, prefer: email ? 'email' : undefined };
}

const lineOf = (p: Person) =>
  [[p.name, p.role].filter(Boolean).join(', '), p.email].filter(Boolean).join(' · ');

export function ContactCard({ a }: { a: Application }) {
  const { t } = useT('tracker');
  const [edit, setEdit] = useState(false);
  const p = personOf(a);
  const board = t(`common:source.${a.source}`);
  const channels = p ? CHANNELS.filter((c) => p[c.k]) : [];
  return (
    <Card
      title={t('contact.title')}
      gap={14}
      aside={
        p && (
          <Button kind="transparent" icon="edit" onClick={() => setEdit(true)}>
            {t('contact.edit')}
          </Button>
        )
      }
    >
      {p ? (
        <>
          <div className="row" style={{ gap: 12 }}>
            <Avatar name={p.name} size="lg" />
            <div style={{ minWidth: 0 }}>
              <div data-text-style="label-lg" className="truncate">
                {p.name}
              </div>
              <div data-text-style="body-sm" className="muted truncate">
                {[p.role, a.company].filter(Boolean).join(' · ')}
              </div>
            </div>
          </div>
          {p.from && (
            <div className="row-wrap" style={{ gap: 6 }}>
              <Badge variant="gray">{t(`contact.from.${p.from}`, { board })}</Badge>
            </div>
          )}
          {(channels.length > 0 || p.prefer === 'chat') && (
            <ul className="cb-channels">
              {p.prefer === 'chat' && (
                <li>
                  <TileIcon name="chat" size="xs" />
                  <span data-text-style="body" className="truncate">
                    {t('contact.chatOn', { board })}
                  </span>
                  <Badge variant="info">{t('contact.preferred')}</Badge>
                </li>
              )}
              {channels.map((c) => (
                <li key={c.k}>
                  <TileIcon name={c.icon} size="xs" />
                  <TextLink
                    href={c.href(p[c.k]!)}
                    target={c.k === 'email' || c.k === 'phone' ? undefined : '_blank'}
                    rel="noreferrer"
                    data-text-style="body"
                    className="truncate"
                  >
                    {p[c.k]}
                  </TextLink>
                  {p.prefer === c.k && <Badge variant="info">{t('contact.preferred')}</Badge>}
                  <Button
                    kind="transparent"
                    square
                    icon="copy"
                    aria-label={t('contact.copy', { what: t(`contact.ch.${c.k}`) })}
                    onClick={() => {
                      void navigator.clipboard?.writeText(p[c.k]!);
                      toast(t('contact.copied'), { icon: 'copy' });
                    }}
                  />
                </li>
              ))}
            </ul>
          )}
          {channels.length === 0 && p.prefer !== 'chat' && (
            <p data-text-style="body-sm" className="muted">
              {t('contact.noChannels')}
            </p>
          )}
        </>
      ) : (
        <>
          <p data-text-style="body" className="muted">
            {t('contact.empty')}
          </p>
          <div className="row">
            <Button kind="ghost" icon="plus" onClick={() => setEdit(true)}>
              {t('contact.add')}
            </Button>
          </div>
        </>
      )}
      {edit && <ContactDialog a={a} initial={p} onClose={() => setEdit(false)} />}
    </Card>
  );
}

function ContactDialog({
  a,
  initial,
  onClose,
}: {
  a: Application;
  initial?: Person;
  onClose: () => void;
}) {
  const { t } = useT('tracker');
  const update = useUpdateApplication();
  const board = t(`common:source.${a.source}`);
  const [p, setP] = useState<Person>(initial ?? { name: '', from: 'board' });
  const set = (patch: Partial<Person>) => setP((x) => ({ ...x, ...patch }));
  const roles = t('targets:people.roles', { returnObjects: true }) as string[];
  const email = p.email?.trim();
  const badEmail = !!email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  const can: Channel[] = ['chat', ...CHANNELS.filter((c) => p[c.k]?.trim()).map((c) => c.k)];
  const prefer = p.prefer && can.includes(p.prefer) ? p.prefer : undefined;
  const save = () => {
    const clean: Person = {
      ...p,
      name: p.name.trim(),
      role: p.role?.trim() || undefined,
      email: email || undefined,
      phone: p.phone?.trim() || undefined,
      telegram: p.telegram?.trim() || undefined,
      linkedin: p.linkedin?.trim() || undefined,
      prefer,
    };
    update.mutate(
      { id: a.id, patch: { person: clean, contact: lineOf(clean) } },
      {
        onSuccess: () => {
          toast(t('contact.saved'), { tone: 'success' });
          onClose();
        },
      },
    );
  };
  const remove = () => {
    const before = { person: a.person, contact: a.contact };
    update.mutate(
      { id: a.id, patch: { person: undefined, contact: undefined } },
      {
        onSuccess: () => {
          toast(t('contact.removed'), {
            action: {
              label: t('common:undo'),
              onClick: () => update.mutate({ id: a.id, patch: before }),
            },
          });
          onClose();
        },
      },
    );
  };
  return (
    <Modal
      open
      onClose={onClose}
      width={560}
      title={initial ? t('contact.editTitle') : t('contact.addTitle')}
      sub={a.company}
      footer={
        <>
          {initial && (
            <Button
              kind="transparent"
              tone="negative"
              size="md"
              icon="trash"
              onClick={remove}
              style={{ marginInlineEnd: 'auto' }}
            >
              {t('contact.remove')}
            </Button>
          )}
          <Button kind="ghost" size="md" onClick={onClose}>
            {t('common:cancel')}
          </Button>
          <Button
            size="md"
            disabled={!p.name.trim() || badEmail}
            loading={update.isPending}
            onClick={save}
          >
            {t('common:save')}
          </Button>
        </>
      }
    >
      <div className="split split-even">
        <Field
          label={t('contact.name')}
          placeholder={t('contact.namePh')}
          value={p.name}
          onChange={(e) => set({ name: e.target.value })}
          autoFocus
        />
        <ComboField
          label={t('contact.role')}
          value={p.role ?? ''}
          onChange={(v) => set({ role: v })}
          options={roles}
        />
      </div>
      <SelectField<ContactFrom>
        label={t('contact.fromLabel')}
        value={p.from ?? 'other'}
        onChange={(v) => set({ from: v })}
        options={FROM.map((k) => ({ value: k, label: t(`contact.from.${k}`, { board }) }))}
      />
      <div className="split split-even">
        <Field
          label={t('contact.ch.email')}
          type="email"
          inputMode="email"
          placeholder="anna@company.ru"
          value={p.email ?? ''}
          onChange={(e) => set({ email: e.target.value })}
          error={badEmail ? t('contact.badEmail') : undefined}
        />
        <Field
          label={t('contact.ch.phone')}
          type="tel"
          inputMode="tel"
          placeholder="+7 900 000-00-00"
          value={p.phone ?? ''}
          onChange={(e) => set({ phone: e.target.value })}
        />
      </div>
      <div className="split split-even">
        <Field
          label={t('contact.ch.telegram')}
          placeholder="@anna"
          value={p.telegram ?? ''}
          onChange={(e) => set({ telegram: e.target.value })}
        />
        <Field
          label={t('contact.ch.linkedin')}
          placeholder="linkedin.com/in/anna"
          value={p.linkedin ?? ''}
          onChange={(e) => set({ linkedin: e.target.value })}
        />
      </div>
      <SelectField<string>
        label={t('contact.preferLabel')}
        hint={t('contact.preferHint')}
        value={prefer ?? ''}
        onChange={(v) => set({ prefer: (v || undefined) as Channel | undefined })}
        options={[
          { value: '', label: t('contact.preferAny') },
          ...can.map((c) => ({
            value: c,
            label: c === 'chat' ? t('contact.chatOn', { board }) : t(`contact.ch.${c}`),
          })),
        ]}
      />
    </Modal>
  );
}
