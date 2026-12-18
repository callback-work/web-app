import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Badge,
  Button,
  Card,
  Empty,
  Icon,
  InfoRow,
  PageHeader,
  Segmented,
  SkeletonRows,
  StatusLine,
  TextAreaField,
  toast,
} from '@/shared/ui';
import { useT } from '@/shared/i18n';
import { useFormat } from '@/shared/lib/intl';
import { ProGate } from '@/features/billing/ui/ProGate';
import { addFact, removeFact, skillsIn } from '../model/facts';
import type { Fact, FactSource } from '../model/facts';
import { useFacts } from '../model/useFacts';
import { useDictation, voiceSupported } from '../model/voice';

type Filter = 'all' | FactSource;
const ICON = { resume: 'doc', answer: 'chat', interview: 'refresh', own: 'user' } as const;

export function MemoryPage() {
  const { t } = useT('memory');
  const { facts, known, loading } = useFacts();
  const [filter, setFilter] = useState<Filter>('all');
  const shown = filter === 'all' ? facts : facts.filter((f) => f.source === filter);
  const skills = new Set(facts.flatMap((f) => f.skills));
  const bare = known.filter((k) => !skills.has(k));
  return (
    <div className="stack-24">
      <PageHeader
        title={t('title')}
        sub={loading ? undefined : t('sub', { count: facts.length })}
      />
      <ProGate feature="memory">
        <div className="split">
          <AddFact known={known} />
          <Card title={t('skills.title')} gap={12}>
            <p data-text-style="body" className="muted">
              {t('skills.text')}
            </p>
            <div className="row-wrap" style={{ gap: 6 }}>
              {[...skills].map((s) => (
                <Badge key={s} variant="success">
                  {s}
                </Badge>
              ))}
            </div>
            {bare.length > 0 && (
              <>
                <p data-text-style="body-sm" className="muted">
                  {t('skills.bare')}
                </p>
                <div className="row-wrap" style={{ gap: 6 }}>
                  {bare.slice(0, 10).map((s) => (
                    <Badge key={s} variant="warning">
                      {s}
                    </Badge>
                  ))}
                </div>
              </>
            )}
          </Card>
        </div>
        <Card title={t('list.title')} gap={12}>
          <Segmented<Filter>
            label={t('list.filter')}
            value={filter}
            onChange={(v) => setFilter(v)}
            items={(['all', 'resume', 'answer', 'interview', 'own'] as const).map((k) => ({
              value: k,
              label: t(`source.${k}`),
              count: k === 'all' ? facts.length : facts.filter((f) => f.source === k).length,
            }))}
          />
          {loading ? (
            <SkeletonRows n={4} avatar={false} />
          ) : shown.length > 0 ? (
            <div>
              {shown.map((f, i) => (
                <FactRow key={f.id} f={f} last={i === shown.length - 1} />
              ))}
            </div>
          ) : (
            <Empty icon="memory" title={t(`list.empty.${filter}`)} />
          )}
        </Card>
      </ProGate>
    </div>
  );
}

function FactRow({ f, last }: { f: Fact; last: boolean }) {
  const { t } = useT('memory');
  const fm = useFormat();
  const where = [
    t(`from.${f.source}`, { origin: f.origin }),
    f.voice && t('voice'),
    f.at && fm.day(f.at),
  ]
    .filter(Boolean)
    .join(' · ');
  return (
    <InfoRow
      icon={ICON[f.source]}
      title={f.text}
      last={last}
      text={
        <>
          {where}
          {f.skills.length > 0 && (
            <span className="row-wrap" style={{ gap: 4, marginTop: 6 }}>
              {f.skills.map((s) => (
                <Badge key={s} variant="gray">
                  {s}
                </Badge>
              ))}
            </span>
          )}
        </>
      }
      right={
        f.source === 'own' ? (
          <Button
            kind="transparent"
            square
            aria-label={t('remove')}
            onClick={() => {
              removeFact(f.id);
              toast(t('removed'));
            }}
          >
            <Icon name="trash" />
          </Button>
        ) : undefined
      }
    />
  );
}

function AddFact({ known }: { known: string[] }) {
  const { t } = useT('memory');
  const { i18n } = useTranslation();
  const [text, setText] = useState('');
  const [voiced, setVoiced] = useState(false);
  const voice = useDictation(i18n.language, (s) => {
    setText((x) => (x ? `${x.trimEnd()} ${s}` : s));
    setVoiced(true);
  });
  const found = skillsIn(text, known);
  const onSave = () => {
    voice.stop();
    addFact(text, known, voiced);
    setText('');
    setVoiced(false);
    toast(t('add.saved'), { tone: 'success' });
  };
  return (
    <Card title={t('add.title')} gap={12}>
      <TextAreaField
        label={t('add.label')}
        hint={voice.on ? voice.live || t('add.listening') : t('add.hint')}
        value={text}
        onChange={(v) => setText(v)}
        rows={4}
        placeholder={t('add.ph')}
      />
      {voice.error && (
        <StatusLine tone="warning" icon="mic">
          {t(voice.error === 'not-allowed' ? 'add.denied' : 'add.voiceError')}
        </StatusLine>
      )}
      {found.length > 0 && (
        <div className="row-wrap" style={{ gap: 4 }}>
          <span data-text-style="body-sm" className="muted">
            {t('add.proves')}
          </span>
          {found.map((s) => (
            <Badge key={s} variant="gray">
              {s}
            </Badge>
          ))}
        </div>
      )}
      <div className="row-wrap">
        <Button size="md" disabled={text.trim().length < 10} onClick={onSave}>
          {t('add.save')}
        </Button>
        {voiceSupported() &&
          (voice.on ? (
            <Button size="md" kind="ghost" icon="stop" onClick={() => voice.stop()}>
              {t('add.stop')}
            </Button>
          ) : (
            <Button size="md" kind="ghost" icon="mic" onClick={() => voice.start()}>
              {t('add.voice')}
            </Button>
          ))}
      </div>
      {!voiceSupported() && (
        <p data-text-style="body-sm" className="muted">
          {t('add.noVoice')}
        </p>
      )}
    </Card>
  );
}
