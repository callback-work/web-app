import { useEffect, useEffectEvent, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Button, Field, Modal, RadioRows, StatusLine, toast } from '@/shared/ui';
import { useT } from '@/shared/i18n';
import { useFormat } from '@/shared/lib/intl';
import { connectLocal, findLocalModels } from '../model/store';

export function LocalModelDialog({
  open,
  onClose,
  example,
}: {
  open: boolean;
  onClose: () => void;
  example?: boolean;
}) {
  const { t } = useT('models');
  const f = useFormat();
  const [url, setUrl] = useState('http://localhost:11434');
  const [model, setModel] = useState('');
  const find = useMutation({
    mutationFn: async () =>
      example
        ? [
            { name: 'llama3.1:8b', size: 4.9e9 },
            { name: 'qwen2.5:7b', size: 4.7e9 },
          ]
        : findLocalModels(url),
    onSuccess: (list) => setModel(list[0]?.name ?? ''),
  });
  const resetFind = useEffectEvent(() => find.reset());
  useEffect(() => {
    if (open) {
      resetFind();
    }
  }, [open]);
  const steps = t('local.steps', { returnObjects: true }) as string[];

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('local.title')}
      width={560}
      footer={
        find.isSuccess && find.data.length > 0 ? (
          <>
            <Button kind="ghost" size="md" onClick={onClose}>
              {t('common:cancel')}
            </Button>
            <Button
              size="md"
              onClick={() => {
                connectLocal(url, model);
                toast(t('local.used', { model }));
                onClose();
              }}
            >
              {t('local.use')}
            </Button>
          </>
        ) : (
          <>
            <Button kind="ghost" size="md" onClick={onClose}>
              {t('common:cancel')}
            </Button>
            <Button size="md" loading={find.isPending} onClick={() => find.mutate()}>
              {find.isError ? t('common:retry') : t('local.find')}
            </Button>
          </>
        )
      }
    >
      {!find.isSuccess && (
        <ol data-text-style="body" className="prose-list">
          {steps.map((s) => (
            <li key={s}>
              {s.includes('ollama pull') ? (
                <>
                  {s.split('ollama pull')[0]}
                  <code className="mono">ollama pull {s.split('ollama pull ')[1]}</code>
                </>
              ) : (
                s
              )}
            </li>
          ))}
        </ol>
      )}
      <Field
        label={t('local.url')}
        value={url}
        onChange={(e) => {
          setUrl(e.target.value);
          find.reset();
        }}
        hint={t('local.urlHint')}
        inputMode="url"
        spellCheck={false}
      />
      {find.isError && (
        <StatusLine tone="warning" action={{ label: t('local.how'), to: '/help' }}>
          {t('local.notRunning')}
        </StatusLine>
      )}
      {find.isSuccess && (
        <>
          <StatusLine tone="success" icon="check">
            {t('local.found', { n: find.data.length })}
          </StatusLine>
          <RadioRows
            label={t('local.model')}
            value={model}
            onChange={(v) => setModel(v)}
            items={find.data.map((m) => ({
              value: m.name,
              title: m.name,
              text: `${f.gigabytes(m.size / 1e9)}${example ? ` · ${t('local.exampleNote')}` : ''}`,
            }))}
          />
          <StatusLine tone="info">{t('local.weaker')}</StatusLine>
        </>
      )}
    </Modal>
  );
}
