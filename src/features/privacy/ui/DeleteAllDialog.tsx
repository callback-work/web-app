import { useState } from 'react';
import { Button, Icon, Modal, ProgressSteps, StatusLine } from '@/shared/ui';
import { useT } from '@/shared/i18n';
import { useDemo } from '@/shared/lib/demo';
import { clearStored } from '@/shared/lib/storage';
import { downloadBlob } from '@/shared/lib/docx';
import { disconnect as disconnectMail } from '@/features/mail/model/store';
import { backupName, makeBackup } from '../model/backup';

const quietly = async (p: Promise<unknown>) => {
  try {
    await p;
  } catch {}
};

export function DeleteAllDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useT('privacy');
  const plan = useDemo((s) => s.plan);
  const [step, setStep] = useState(-1);
  const steps = t('del.steps', { returnObjects: true }) as string[];
  const run = async (backup: boolean) => {
    if (backup) {
      downloadBlob(await makeBackup(), backupName());
    }
    setStep(0);
    const mailOff = quietly(disconnectMail());
    const wipe = async () => {
      await mailOff;
      await clearStored();
      window.location.hash = '#/no-data';
      window.location.reload();
    };
    let i = 0;
    const id = setInterval(() => {
      i += 1;
      setStep(i);
      if (i >= steps.length) {
        clearInterval(id);
        void wipe();
      }
    }, 700);
  };
  if (step >= 0) {
    return (
      <Modal
        open={open}
        onClose={() => {}}
        title={t('del.progress')}
        sub={t('del.progressSub')}
        width={480}
        alert
      >
        <ProgressSteps steps={steps} current={step} />
      </Modal>
    );
  }
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('del.title')}
      width={440}
      alert
      footer={
        <div className="stack-8" style={{ width: '100%' }}>
          <Button
            size="md"
            fullWidth
            onClick={() => {
              void run(true);
            }}
          >
            {t('del.withBackup')}
          </Button>
          <Button
            size="md"
            kind="negative"
            fullWidth
            onClick={() => {
              void run(false);
            }}
          >
            {t('del.without')}
          </Button>
          <Button size="md" kind="transparent" fullWidth onClick={onClose}>
            {t('common:cancel')}
          </Button>
        </div>
      }
    >
      <span style={{ color: 'var(--red)' }}>
        <Icon name="trash" size="xl" />
      </span>
      <p data-text-style="body" className="muted">
        {t('del.text')}
      </p>
      {plan === 'pro' && <StatusLine tone="warning">{t('del.pro')}</StatusLine>}
    </Modal>
  );
}
