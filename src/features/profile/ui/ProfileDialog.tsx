import { useState } from 'react';
import { Button, Card, FORM_GAP, Modal, toast } from '@/shared/ui';
import { useT } from '@/shared/i18n';
import { profileStore, saveProfile, useProfile } from '../model/store';
import { ProfileForm } from './ProfileForm';
import { AutosearchCard } from './AutosearchPage';

export function ProfileDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useT('profile');
  const [draft, setDraft] = useState(() => profileStore.get());
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('title')}
      sub={t('sub')}
      width={560}
      footer={
        <>
          <Button kind="ghost" size="md" onClick={onClose}>
            {t('later')}
          </Button>
          <Button
            size="md"
            onClick={() => {
              saveProfile(draft);
              toast(t('saved'));
              onClose();
            }}
          >
            {t('common:save')}
          </Button>
        </>
      }
    >
      <ProfileForm value={draft} onChange={(p) => setDraft(p)} />
    </Modal>
  );
}

export function ProfileSettings() {
  const { t } = useT('profile');
  const p = useProfile((s) => s);
  return (
    <>
      <Card title={t('settingsTitle')} gap={FORM_GAP}>
        <ProfileForm value={p} onChange={(next) => saveProfile(next)} />
      </Card>
      <AutosearchCard />
    </>
  );
}
