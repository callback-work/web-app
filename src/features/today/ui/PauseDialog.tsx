import { useState } from 'react';
import { Button, DateInput, Modal, toast } from '@/shared/ui';
import { useT } from '@/shared/i18n';
import { useFormat, addDays } from '@/shared/lib/intl';
import { setPause } from '../model/useToday';

export function PauseDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useT('today');
  const f = useFormat();
  const [until, setUntil] = useState(addDays(14).toISOString().slice(0, 10));
  const points = t('pauseSheet.points', { returnObjects: true }) as string[];
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('pauseSheet.title')}
      width={480}
      footer={
        <>
          <Button kind="ghost" size="md" onClick={onClose}>
            {t('common:cancel')}
          </Button>
          <Button
            size="md"
            disabled={!until}
            onClick={() => {
              setPause(new Date(until).toISOString());
              toast(t('pauseSheet.done', { date: f.day(until) }), { icon: 'pause' });
              onClose();
            }}
          >
            {t('pauseSheet.submit')}
          </Button>
        </>
      }
    >
      <DateInput
        label={t('pauseSheet.until')}
        value={until}
        onChange={(v) => setUntil(v)}
        min={addDays(1).toISOString().slice(0, 10)}
        hint={t('pauseSheet.untilHint')}
      />
      <ul data-text-style="body" className="muted prose-list">
        {points.map((p) => (
          <li key={p}>{p}</li>
        ))}
      </ul>
    </Modal>
  );
}
