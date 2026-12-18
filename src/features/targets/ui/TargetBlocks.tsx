import { useState } from 'react';
import {
  Avatar,
  Badge,
  Button,
  Card,
  DateInput,
  DotsMenu,
  ComboField,
  Field,
  ListRow,
  Modal,
  RadioRows,
  SelectField,
  TextAreaField,
  toast,
} from '@/shared/ui';
import { useT } from '@/shared/i18n';
import { useFormat } from '@/shared/lib/intl';
import { useVacancies } from '@/features/vacancies/model/useVacancies';
import { copyText } from '@/features/events/model/calendar';
import { useProfile } from '@/features/profile/model/store';
import { factsFor } from '@/features/memory/model/facts';
import { useFacts } from '@/features/memory/model/useFacts';
import {
  addPerson,
  isDue,
  markWritten,
  removePerson,
  updatePerson,
  updateTarget,
} from '../model/targets';
import type { Channel, Kind, Person, Target } from '../model/targets';
import { draftMessage } from '../model/draft';

const CHANNELS: Channel[] = ['telegram', 'linkedin', 'mail', 'friend'];

export function People({ x }: { x: Target }) {
  const { t } = useT('targets');
  const f = useFormat();
  const [adding, setAdding] = useState(false);
  const [draftFor, setDraftFor] = useState<Person | null>(null);
  return (
    <Card title={t('people.title')} gap={12}>
      <p data-text-style="body" className="muted">
        {t('people.text')}
      </p>
      {x.people.length > 0 && (
        <div>
          {x.people.map((p, i) => (
            <ListRow
              key={p.id}
              left={<Avatar name={p.name} />}
              title={p.name}
              last={i === x.people.length - 1}
              sub={[
                p.role,
                t(`channel.${p.channel}`),
                p.repliedAt
                  ? t('people.replied')
                  : p.writtenAt
                    ? t('people.written', { when: f.relDays(p.writtenAt) })
                    : t('people.notYet'),
              ]
                .filter(Boolean)
                .join(' · ')}
              right={
                <>
                  {p.repliedAt ? (
                    <Badge variant="success">{t('people.repliedBadge')}</Badge>
                  ) : (
                    <Button kind="ghost" icon="chat" onClick={() => setDraftFor(p)}>
                      {p.writtenAt ? t('people.followUp') : t('people.write')}
                    </Button>
                  )}
                  <DotsMenu
                    label={t('people.menu', { name: p.name })}
                    items={[
                      ...(p.writtenAt && !p.repliedAt
                        ? [
                            {
                              label: t('people.markReplied'),
                              onSelect: () => {
                                updatePerson(x.id, p.id, { repliedAt: new Date().toISOString() });
                                updateTarget(x.id, { nextAt: undefined });
                              },
                            },
                          ]
                        : []),
                      {
                        label: t('people.remove'),
                        danger: true,
                        onSelect: () => removePerson(x.id, p.id),
                      },
                    ]}
                  />
                </>
              }
            />
          ))}
        </div>
      )}
      <div className="row">
        <Button kind="ghost" icon="plus" onClick={() => setAdding(true)}>
          {t('people.add')}
        </Button>
      </div>
      {adding && <PersonDialog x={x} onClose={() => setAdding(false)} />}
      {draftFor && <DraftDialog x={x} p={draftFor} onClose={() => setDraftFor(null)} />}
    </Card>
  );
}

function PersonDialog({ x, onClose }: { x: Target; onClose: () => void }) {
  const { t } = useT('targets');
  const [name, setName] = useState('');
  const [role, setRole] = useState('');
  const [channel, setChannel] = useState<Channel>('telegram');
  const [kind, setKind] = useState<Kind>('hiring');
  const onSave = () => {
    addPerson(x.id, { name: name.trim(), role: role.trim(), channel, kind });
    onClose();
  };
  return (
    <Modal
      open
      onClose={onClose}
      title={t('people.addTitle', { company: x.company })}
      width={520}
      footer={
        <>
          <Button kind="ghost" size="md" onClick={onClose}>
            {t('common:cancel')}
          </Button>
          <Button size="md" disabled={!name.trim()} onClick={onSave}>
            {t('people.add')}
          </Button>
        </>
      }
    >
      <Field
        label={t('people.name')}
        value={name}
        onChange={(e) => setName(e.target.value)}
        autoFocus
      />
      <ComboField
        label={t('people.role')}
        placeholder={t('people.rolePh')}
        value={role}
        onChange={(v) => setRole(v)}
        options={t('people.roles', { returnObjects: true }) as string[]}
      />
      <SelectField<Channel>
        label={t('people.channel')}
        value={channel}
        onChange={(v) => setChannel(v)}
        options={CHANNELS.map((c) => ({ value: c, label: t(`channel.${c}`) }))}
      />
      <RadioRows<Kind>
        label={t('people.kind')}
        value={kind}
        onChange={(v) => setKind(v)}
        items={(['hiring', 'friend'] as const).map((k) => ({
          value: k,
          title: t(`kind.${k}`),
          text: t(`kindHint.${k}`),
        }))}
      />
    </Modal>
  );
}

function DraftDialog({ x, p, onClose }: { x: Target; p: Person; onClose: () => void }) {
  const { t } = useT('targets');
  const roles = useProfile((s) => s.roles);
  const job = (useVacancies().data ?? []).find((v) => v.company === x.company && !v.hidden);
  const words = (s: string) =>
    s
      .toLowerCase()
      .split(/[^\p{L}]+/u)
      .filter((w) => w.length > 3)
      .map((w) => w.slice(0, 5));
  const role =
    (job && roles.find((r) => words(r).some((w) => words(job.title).includes(w)))) ??
    roles[0] ??
    '';
  const { facts } = useFacts();
  const fact =
    (job ? job.matched.flatMap((m) => factsFor(facts, m))[0] : undefined) ??
    facts.find((f) => f.source === 'own') ??
    facts.find((f) => f.source === 'resume');
  const [text, setText] = useState(() =>
    p.writtenAt
      ? t('draft.followUp', { name: p.name.split(/\s+/)[0] })
      : draftMessage(t, p, { company: x.company, role, fact: fact?.text, job: job?.title }),
  );
  return (
    <Modal
      open
      onClose={onClose}
      title={
        p.writtenAt
          ? t('draft.followUpTitle', { name: p.name })
          : t('draft.title', { name: p.name })
      }
      sub={t('draft.sub', { channel: t(`channel.${p.channel}`) })}
      width={560}
      footer={
        <>
          <Button
            kind="ghost"
            size="md"
            icon="copy"
            onClick={async () => {
              if (await copyText(text)) {
                toast(t('common:copied'), { icon: 'copy' });
              }
            }}
          >
            {t('draft.copy')}
          </Button>
          <Button
            size="md"
            icon="check"
            onClick={() => {
              markWritten(x.id, p.id);
              toast(t('draft.marked'), { tone: 'success' });
              onClose();
            }}
          >
            {t('draft.sent')}
          </Button>
        </>
      }
    >
      <TextAreaField label={t('draft.label')} value={text} onChange={(v) => setText(v)} rows={8} />
      {fact && !p.writtenAt && (
        <p data-text-style="body-sm" className="muted">
          {t('draft.factNote')}
        </p>
      )}
    </Modal>
  );
}

export function NextMove({ x }: { x: Target }) {
  const { t } = useT('targets');
  const f = useFormat();
  const [date, setDate] = useState(x.nextAt?.slice(0, 10) ?? '');
  const due = isDue(x);
  return (
    <Card title={t('next.title')} gap={12} tint={due ? 'amber' : undefined}>
      <p data-text-style="body">
        {x.nextAt
          ? due
            ? t('next.due')
            : t('next.on', { date: f.day(x.nextAt) })
          : t('next.none')}
      </p>
      <div className="row-wrap" style={{ alignItems: 'flex-end' }}>
        <DateInput
          label={t('next.date')}
          value={date}
          onChange={(v) => setDate(v)}
          min={new Date().toISOString().slice(0, 10)}
        />
        <Button
          kind="ghost"
          size="md"
          disabled={!date}
          onClick={() => {
            updateTarget(x.id, { nextAt: new Date(`${date}T10:00`).toISOString() });
            toast(t('next.saved'));
          }}
        >
          {t('next.set')}
        </Button>
        {x.nextAt && (
          <Button
            kind="transparent"
            size="md"
            onClick={() => {
              updateTarget(x.id, { nextAt: undefined });
              setDate('');
            }}
          >
            {t('next.clear')}
          </Button>
        )}
      </div>
    </Card>
  );
}
