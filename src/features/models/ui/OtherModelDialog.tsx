import { useState } from 'react';
import { Button, Modal, RadioRows } from '@/shared/ui';
import type { RadioItem } from '@/shared/ui';
import { useT } from '@/shared/i18n';
import { defaultModel, PROVIDER_NAME, useModels } from '../model/store';

export function OtherModelDialog({
  open,
  onClose,
  onPick,
}: {
  open: boolean;
  onClose: () => void;
  onPick: (ref: string) => void;
}) {
  const { t } = useT('models');
  const keys = useModels((s) => s.keys);
  const local = useModels((s) => s.local);
  const items: RadioItem[] = [
    ...keys
      .filter((k) => k.status !== 'invalid')
      .map((k) => ({
        value: `key:${k.id}`,
        title: `${t('other.key', { provider: PROVIDER_NAME[k.provider] })}, ${k.models.find((m) => m.id === defaultModel(k, 'adapt'))?.name ?? ''}`,
        text: t('other.keyText', { provider: PROVIDER_NAME[k.provider] }),
      })),
    ...(keys.length > 0
      ? []
      : [{ value: 'nokey', title: t('other.noKey'), text: t('other.noKeyText'), disabled: true }]),
    ...(local
      ? [
          {
            value: 'local',
            title: `${t('other.local')}, ${local.model}`,
            text: t('other.localText'),
          },
        ]
      : []),
  ];
  const first = items.find((i) => !i.disabled)?.value ?? '';
  const [value, setValue] = useState(first);
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('other.title')}
      width={520}
      footer={
        <>
          <Button kind="ghost" size="md" onClick={onClose}>
            {t('common:cancel')}
          </Button>
          <Button size="md" disabled={!first} onClick={() => onPick(value || first)}>
            {t('other.retry')}
          </Button>
        </>
      }
    >
      <RadioRows
        label={t('other.label')}
        value={value || first}
        onChange={(v) => setValue(v)}
        items={items}
      />
      <p data-text-style="body-sm" className="muted">
        {t('other.note')}
      </p>
      <div className="row">
        <Button kind="transparent" to="/settings/models" onClick={onClose}>
          {t('other.settings')}
        </Button>
      </div>
    </Modal>
  );
}
