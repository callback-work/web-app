import { useEffect, useEffectEvent, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import {
  Button,
  Field,
  Modal,
  ProgressSteps,
  Segmented,
  SelectField,
  StatusLine,
  SwitchRow,
  TextLink,
  toast,
} from '@/shared/ui';
import { useT } from '@/shared/i18n';
import { ApiError } from '@/shared/api/client';
import {
  checkKey,
  defaultModel,
  KEY_HELP,
  KEY_PREFIX,
  PROVIDER_NAME,
  saveKey,
} from '../model/store';
import type { Provider } from '../model/store';

export function AddKeyDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useT('models');
  const [provider, setProvider] = useState<Provider>('anthropic');
  const [key, setKey] = useState('');
  const [main, setMain] = useState(true);
  const [model, setModel] = useState('');
  const check = useMutation({
    mutationFn: async () => checkKey(provider, key),
    onSuccess: (r) => setModel(defaultModel({ models: r.models }, 'adapt')),
  });
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setKey('');
    }
  }
  const resetCheck = useEffectEvent(() => check.reset());
  useEffect(() => {
    if (open) {
      resetCheck();
    }
  }, [open]);
  useEffect(() => resetCheck(), [provider]);

  const name = PROVIDER_NAME[provider];
  const err = check.error instanceof ApiError ? check.error.code : null;
  const models = check.data?.models ?? [];
  const save = async (status: 'ok' | 'limit') => {
    await saveKey(provider, key, {
      masked: check.data?.masked ?? `${key.slice(0, 6)}…${key.slice(-4)}`,
      models,
      status,
      main: status === 'ok' && main,
      model: model || undefined,
    });
    toast(t('add.saved', { provider: name }), { tone: 'success' });
    onClose();
  };
  const footer = check.isSuccess ? (
    <>
      <Button kind="ghost" size="md" onClick={onClose}>
        {t('common:cancel')}
      </Button>
      <Button
        size="md"
        onClick={() => {
          void save('ok');
        }}
      >
        {t('add.save')}
      </Button>
    </>
  ) : err === 'limit' ? (
    <>
      <Button kind="ghost" size="md" onClick={onClose}>
        {t('common:cancel')}
      </Button>
      <Button
        size="md"
        onClick={() => {
          void save('limit');
        }}
      >
        {t('add.saveSpare')}
      </Button>
    </>
  ) : (
    <>
      <Button kind="ghost" size="md" onClick={onClose}>
        {t('common:cancel')}
      </Button>
      <Button
        size="md"
        disabled={key.trim().length < 4}
        loading={check.isPending}
        onClick={() => check.mutate()}
      >
        {err === 'invalid' ? t('add.retry') : t('add.check')}
      </Button>
    </>
  );

  return (
    <Modal open={open} onClose={onClose} title={t('add.title')} width={560} footer={footer}>
      <div className="stack-8">
        <span data-text-style="label">{t('add.provider')}</span>
        <Segmented<Provider>
          stretch
          label={t('add.provider')}
          value={provider}
          onChange={(v) => setProvider(v)}
          items={(Object.keys(PROVIDER_NAME) as Provider[]).map((p) => ({
            value: p,
            label: PROVIDER_NAME[p],
          }))}
        />
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!check.isSuccess) {
            check.mutate();
          }
        }}
      >
        <Field
          label={t('add.key')}
          value={key}
          onChange={(e) => {
            setKey(e.target.value);
            if (check.isError) {
              check.reset();
            }
          }}
          placeholder={KEY_PREFIX[provider]}
          autoComplete="off"
          spellCheck={false}
          className="mono"
          readOnly={check.isPending || check.isSuccess}
          hint={err === 'invalid' ? undefined : t('add.hint')}
          error={err === 'invalid' ? t('add.invalid', { provider: name }) : undefined}
        />
      </form>
      {check.isPending && (
        <ProgressSteps
          steps={t('add.checking', { returnObjects: true, provider: name }) as string[]}
          current={0}
        />
      )}
      {check.isSuccess && (
        <>
          <StatusLine tone="success" icon="check">
            {t('add.ok', { n: models.length || 1 })}
          </StatusLine>
          {models.length > 0 && (
            <SelectField
              label={t('add.model')}
              value={model}
              onChange={(v) => setModel(v)}
              options={models.map((m) => ({ value: m.id, label: m.name }))}
            />
          )}
          <SwitchRow
            label={t('add.main')}
            description={t('add.mainText')}
            checked={main}
            onChange={(v) => setMain(v)}
          />
        </>
      )}
      {err === 'limit' && (
        <StatusLine tone="warning">{t('add.limit', { provider: name })}</StatusLine>
      )}
      {err === 'network' && (
        <StatusLine
          tone="warning"
          icon="wifi"
          action={{ label: t('common:retry'), onClick: () => check.mutate() }}
        >
          {t('add.offline')}
        </StatusLine>
      )}
      <p data-text-style="body-sm" className="muted">
        {t('add.safe', { provider: name })}
      </p>
      {!check.isSuccess && (
        <TextLink
          data-text-style="body-sm"
          href={KEY_HELP[provider]}
          target="_blank"
          rel="noreferrer"
        >
          {t('add.where', { provider: name })}
        </TextLink>
      )}
    </Modal>
  );
}
