import { useState } from 'react';
import {
  Button,
  FileDrop,
  PasswordInput,
  Modal,
  StatusLine,
  TabList,
  TabPanel,
  Tabs,
  toast,
} from '@/shared/ui';
import { useT } from '@/shared/i18n';
import { useFormat } from '@/shared/lib/intl';
import { downloadBlob } from '@/shared/lib/docx';
import { applyBackup, backupName, makeBackup, markBackup, readBackup } from '../model/backup';

type Mode = 'save' | 'restore';

export function BackupDialog({
  open,
  onClose,
  initial = 'save',
}: {
  open: boolean;
  onClose: () => void;
  initial?: Mode;
}) {
  const { t } = useT('privacy');
  const f = useFormat();
  const [mode, setMode] = useState<Mode>(initial);
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<'broken' | 'password' | 'wrong' | null>(null);
  const [fileText, setFileText] = useState<string | null>(null);

  const onSave = async () => {
    setBusy(true);
    const name = backupName();
    downloadBlob(await makeBackup(password || undefined), name);
    markBackup();
    setBusy(false);
    toast(t('backup.saved', { name }), { tone: 'success' });
    onClose();
  };
  const tryRestore = async (text: string, pw?: string) => {
    setBusy(true);
    const r = await readBackup(text, pw);
    setBusy(false);
    if (!r.ok) {
      setError(r.reason);
      setFileText(text);
      return;
    }
    downloadBlob(await makeBackup(), `before-restore-${backupName()}`);
    applyBackup(r.backup);
    toast(t('backup.restored', { date: f.day(r.backup.createdAt) }), { tone: 'success' });
    setTimeout(() => window.location.reload(), 900);
  };
  const pick = async (file: File) => {
    setError(null);
    await tryRestore(await file.text());
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('backup.title')}
      width={520}
      footer={
        mode === 'save' ? (
          <>
            <Button kind="ghost" size="md" onClick={onClose}>
              {t('common:cancel')}
            </Button>
            <Button size="md" icon="download" loading={busy} onClick={onSave}>
              {t('backup.submit')}
            </Button>
          </>
        ) : error === 'password' || error === 'wrong' ? (
          <>
            <Button kind="ghost" size="md" onClick={onClose}>
              {t('common:cancel')}
            </Button>
            <Button
              size="md"
              loading={busy}
              onClick={() => {
                if (fileText) {
                  void tryRestore(fileText, password);
                }
              }}
            >
              {t('backup.open')}
            </Button>
          </>
        ) : (
          <Button kind="ghost" size="md" onClick={onClose}>
            {t('common:cancel')}
          </Button>
        )
      }
    >
      <Tabs<Mode>
        value={mode}
        onChange={(m) => {
          setMode(m);
          setError(null);
          setPassword('');
        }}
      >
        <TabList<Mode>
          label={t('backup.modes')}
          items={[
            { value: 'save', label: t('backup.save') },
            { value: 'restore', label: t('backup.restore') },
          ]}
        />
        <TabPanel value="save" className="stack-20">
          <p data-text-style="body">{t('backup.text')}</p>
          <PasswordInput
            label={t('backup.password')}
            autoComplete="new-password"
            placeholder={t('backup.passwordPh')}
            value={password}
            onChange={(v) => setPassword(v)}
            hint={t('backup.passwordHint')}
          />
        </TabPanel>
        <TabPanel value="restore" className="stack-20">
          {error === 'broken' && <StatusLine tone="error">{t('backup.broken')}</StatusLine>}
          {(error === 'password' || error === 'wrong') && (
            <PasswordInput
              label={t('backup.needPassword')}
              autoComplete="current-password"
              value={password}
              onChange={(v) => setPassword(v)}
              error={error === 'wrong' ? t('backup.wrongPassword') : undefined}
            />
          )}
          {error !== 'password' && error !== 'wrong' && (
            <FileDrop
              accept="application/json,.json"
              loading={busy}
              title={t('backup.drop')}
              hint={t('backup.dropHint')}
              pickLabel={error ? t('backup.another') : t('backup.pick')}
              onFile={(f) => {
                void pick(f);
              }}
              onReject={() => setError('broken')}
            />
          )}
          <p data-text-style="body" className="muted">
            {t('backup.restoreText')}
          </p>
        </TabPanel>
      </Tabs>
    </Modal>
  );
}
