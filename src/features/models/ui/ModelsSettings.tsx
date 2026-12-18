import { useState } from 'react';
import type { TFunction } from 'i18next';
import { useNavigate, useSearch } from '@tanstack/react-router';
import {
  Badge,
  Button,
  Card,
  Hint,
  ListRow,
  Modal,
  RadioRows,
  SelectField,
  StatusLine,
  SwitchRow,
  TileIcon,
  toast,
} from '@/shared/ui';
import { useT } from '@/shared/i18n';
import { useFormat } from '@/shared/lib/intl';
import { ApiError } from '@/shared/api/client';
import {
  disconnectLocal,
  moveUp,
  PROVIDER_NAME,
  recheckKey,
  removeKey,
  routeFor,
  setAutoSwitch,
  setMode,
  setTask,
  useModels,
} from '../model/store';
import type { ApiKey, Mode, ModelsState, TaskId } from '../model/store';
import { AddKeyDialog } from './AddKeyDialog';
import { LocalModelDialog } from './LocalModelDialog';

const BADGE = { ok: 'success', limit: 'warning', invalid: 'error' } as const;

const recheckQuietly = async (id: string) => {
  try {
    await recheckKey(id);
  } catch {}
};

export function ModelsSettings() {
  const { t } = useT('models');
  const navigate = useNavigate();
  const search = useSearch({ strict: false }) as { addKey?: boolean; local?: boolean };
  const s = useModels((x) => x);
  const [del, setDel] = useState<ApiKey | null>(null);
  const setSearch = (p: Record<string, unknown>) => {
    void navigate({
      to: '/settings/models',
      search: { ...search, ...p },
      replace: true,
      resetScroll: false,
    });
  };
  const invalid = s.keys.find((k) => k.status === 'invalid');
  const limited = s.keys.find((k) => k.status === 'limit');
  const none = routeFor('analyze', s) === null;

  const onPickMode = (m: Mode) => {
    if (m === 'keys' && s.keys.length === 0) {
      setSearch({ addKey: true });
      return;
    }
    if (m === 'local' && !s.local) {
      setSearch({ local: true });
      return;
    }
    setMode(m);
    toast(t('modeSet', { mode: t(`modes.${m}.title`) }));
  };

  return (
    <>
      {none && (
        <StatusLine tone="info" icon="spark">
          {t('noneLine')}
        </StatusLine>
      )}
      {invalid && (
        <StatusLine
          tone="error"
          action={{ label: t('replaceKey'), onClick: () => setSearch({ addKey: true }) }}
        >
          {t('invalidLine', { provider: PROVIDER_NAME[invalid.provider] })}
        </StatusLine>
      )}
      {limited && (
        <StatusLine
          tone="warning"
          action={{
            label: t('add.retry'),
            onClick: () => {
              void recheckQuietly(limited.id);
            },
          }}
        >
          {t('limitLine', { provider: PROVIDER_NAME[limited.provider] })}
        </StatusLine>
      )}
      <Card title={t('where')} gap={4}>
        <RadioRows<Mode>
          label={t('where')}
          value={none ? ('' as Mode) : s.mode}
          onChange={onPickMode}
          items={(['keys', 'local'] as const).map((m) => ({
            value: m,
            title: t(`modes.${m}.title`),
            text: t(`modes.${m}.text`),
          }))}
        />
      </Card>
      <KeysCard
        keys={s.keys}
        onAdd={() => setSearch({ addKey: true })}
        onDelete={(k) => setDel(k)}
      />
      {s.local && <LocalCard local={s.local} onChange={() => setSearch({ local: true })} />}
      {!none && <TasksCard s={s} />}
      {s.keys.length + (s.local ? 1 : 0) > 1 && <FallbackCard s={s} />}
      <AddKeyDialog
        open={Boolean(search.addKey)}
        onClose={() => setSearch({ addKey: undefined })}
      />
      <LocalModelDialog
        open={Boolean(search.local)}
        onClose={() => setSearch({ local: undefined })}
      />
      <Modal
        open={Boolean(del)}
        onClose={() => setDel(null)}
        title={t('del.title', { provider: del ? PROVIDER_NAME[del.provider] : '' })}
        width={440}
        footer={
          <>
            <Button kind="ghost" size="md" onClick={() => setDel(null)}>
              {t('common:cancel')}
            </Button>
            <Button
              kind="danger"
              size="md"
              onClick={() => {
                if (del) {
                  removeKey(del.id);
                  toast(t('del.done', { provider: PROVIDER_NAME[del.provider] }), {
                    icon: 'trash',
                  });
                }
                setDel(null);
              }}
            >
              {t('del.submit')}
            </Button>
          </>
        }
      >
        <p data-text-style="body">{t('del.text')}</p>
      </Modal>
    </>
  );
}

function LocalCard({
  local,
  onChange,
}: {
  local: NonNullable<ModelsState['local']>;
  onChange: () => void;
}) {
  const { t } = useT('models');
  return (
    <Card title={t('modes.local.title')} gap={8}>
      <ListRow
        left={<TileIcon name="cpu" />}
        last
        title={local.model}
        sub={local.url}
        right={
          <>
            <Button kind="transparent" onClick={onChange}>
              {t('local.change')}
            </Button>
            <Button
              kind="transparent"
              onClick={() => {
                disconnectLocal();
                toast(t('local.off'));
              }}
            >
              {t('local.disconnect')}
            </Button>
          </>
        }
      />
    </Card>
  );
}

function KeysCard({
  keys,
  onAdd,
  onDelete,
}: {
  keys: ApiKey[];
  onAdd: () => void;
  onDelete: (k: ApiKey) => void;
}) {
  const { t } = useT('models');
  const f = useFormat();
  const recheck = async (k: ApiKey) => {
    try {
      await recheckKey(k.id);
    } catch (error) {
      toast(
        t(
          `checkFailed.${error instanceof ApiError && ['invalid', 'limit', 'network'].includes(error.code) ? error.code : 'other'}`,
          { provider: PROVIDER_NAME[k.provider] },
        ),
        { tone: 'error' },
      );
      return;
    }
    toast(t('checked', { provider: PROVIDER_NAME[k.provider] }));
  };
  const add = (
    <Button kind="ghost" icon="plus" onClick={onAdd}>
      {t('addKey')}
    </Button>
  );
  if (keys.length === 0) {
    return (
      <Card title={t('keysTitle')} gap={12}>
        <p data-text-style="body" className="muted">
          {t('keysEmpty')}
        </p>
        <div className="row">{add}</div>
      </Card>
    );
  }
  return (
    <Card title={t('keysTitle')} gap={8} aside={add}>
      <div>
        {keys.map((k, i) => (
          <ListRow
            key={k.id}
            left={<TileIcon name="key" />}
            last={i === keys.length - 1}
            title={
              <>
                {PROVIDER_NAME[k.provider]}{' '}
                <span data-text-style="body-sm" className="muted mono">
                  {k.masked}
                </span>
              </>
            }
            sub={
              k.status === 'ok'
                ? t('keySub.ok', { date: f.relDays(k.lastUsed ?? new Date()) })
                : t(`keySub.${k.status}`)
            }
            right={
              <>
                <Badge variant={BADGE[k.status]}>{t(`keyStatus.${k.status}`)}</Badge>
                <Button
                  kind="transparent"
                  onClick={() => {
                    void recheck(k);
                  }}
                >
                  {t('check')}
                </Button>
                <Hint label={t('removeKey', { provider: PROVIDER_NAME[k.provider] })}>
                  <Button
                    kind="transparent"
                    square
                    icon="trash"
                    aria-label={t('removeKey', { provider: PROVIDER_NAME[k.provider] })}
                    onClick={() => onDelete(k)}
                  />
                </Hint>
              </>
            }
          />
        ))}
      </div>
    </Card>
  );
}

function taskOptions(s: ModelsState, t: TFunction) {
  const opts: Array<{ value: string; label: string }> = [];
  for (const k of s.keys.filter((x) => x.status !== 'invalid')) {
    for (const m of k.models) {
      opts.push({
        value: `key:${k.id}:${m.id}`,
        label: t('viaKey', { provider: PROVIDER_NAME[k.provider], model: m.name }),
      });
    }
  }
  if (s.local) {
    opts.push({
      value: `local:${s.local.model}`,
      label: `${t('modes.local.title')}, ${s.local.model}`,
    });
  }
  return opts;
}

function TasksCard({ s }: { s: ModelsState }) {
  const { t } = useT('models');
  const opts = taskOptions(s, t);
  return (
    <Card title={t('tasks')} gap={14}>
      {s.keys.length > 0 && (
        <p data-text-style="body-sm" className="muted">
          {t('tasksNote')}
        </p>
      )}
      <div>
        {(['analyze', 'adapt', 'mail'] as TaskId[]).map((task, i) => (
          <div key={task} className="cb-task-model" data-last={i === 2 || undefined}>
            <span>
              <span data-text-style="label-lg" style={{ display: 'block' }}>
                {t(`task.${task}.title`)}
              </span>
              <span data-text-style="body-sm" className="muted">
                {t(`task.${task}.text`)}
              </span>
            </span>
            <SelectField
              ariaLabel={t(`task.${task}.title`)}
              value={routeFor(task, s) ?? ''}
              onChange={(v) => setTask(task, v)}
              options={opts}
            />
          </div>
        ))}
      </div>
    </Card>
  );
}

function FallbackCard({ s }: { s: ModelsState }) {
  const { t } = useT('models');
  const label = (ref: string) => {
    if (ref === 'local') {
      return t('modes.local.title');
    }
    const k = s.keys.find((x) => `key:${x.id}` === ref);
    return k ? t('other.key', { provider: PROVIDER_NAME[k.provider] }) : ref;
  };
  return (
    <Card title={t('fallback')} gap={12}>
      <ol className="clean-list">
        {s.fallback.map((ref, i) => (
          <li key={ref} className="cb-fallback-row">
            <span data-text-style="label-lg" className="muted">
              {i + 1}
            </span>
            <span>
              <span data-text-style="label-lg" style={{ display: 'block' }}>
                {label(ref)}
              </span>
              <span data-text-style="body-sm" className="muted">
                {i === 0 ? t('fallbackMain') : t('fallbackSpare')}
              </span>
            </span>
            {i > 0 ? (
              <Button
                kind="transparent"
                onClick={() => moveUp(ref)}
                aria-label={`${t('up')}: ${label(ref)}`}
              >
                {t('up')}
              </Button>
            ) : (
              <span />
            )}
          </li>
        ))}
      </ol>
      <SwitchRow
        label={t('autoSwitch')}
        description={t('autoSwitchText')}
        checked={s.autoSwitch}
        onChange={(on) => setAutoSwitch(on)}
      />
    </Card>
  );
}
