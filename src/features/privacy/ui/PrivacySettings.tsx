import { useEffect, useState } from 'react';
import { useNavigate, useSearch } from '@tanstack/react-router';
import { Button, Card, InfoRow, StatusLine, toast } from '@/shared/ui';
import { useT } from '@/shared/i18n';
import { useFormat } from '@/shared/lib/intl';
import { readStored, writeStored } from '@/shared/lib/storage';
import { downloadBlob } from '@/shared/lib/docx';
import { disconnect, mailboxName, useMail } from '@/features/mail/model/store';
import { lastBackup } from '../model/backup';
import { BackupDialog } from './BackupDialog';
import { DeleteAllDialog } from './DeleteAllDialog';

export function PrivacySettings() {
  const { t } = useT('privacy');
  const address = useMail((s) => s.address);
  const f = useFormat();
  const navigate = useNavigate();
  const search = useSearch({ strict: false }) as { backup?: 'save' | 'restore'; delete?: boolean };
  const setSearch = (p: Record<string, unknown>) => {
    void navigate({
      to: '/settings/privacy',
      search: { ...search, ...p },
      replace: true,
      resetScroll: false,
    });
  };
  const [stats, setStats] = useState<boolean | null>(() =>
    readStored<boolean | null>('stats', null),
  );
  const [usage, setUsage] = useState<number | null>(null);
  const [persisted, setPersisted] = useState<boolean | null>(null);
  const last = lastBackup();
  useEffect(() => {
    const readUsage = async () => {
      try {
        const e = await navigator.storage?.estimate?.();
        if (e) {
          setUsage(e.usage ?? null);
        }
      } catch {}
    };
    const readPersisted = async () => {
      try {
        const p = await navigator.storage?.persisted?.();
        if (p !== undefined) {
          setPersisted(p);
        }
      } catch {}
    };
    void readUsage();
    void readPersisted();
  }, []);
  const persist = async () => {
    const ok = await navigator.storage.persist();
    setPersisted(ok);
    toast(ok ? t('data.persisted') : t('data.persistDenied'));
  };
  const revoke = async () => {
    await disconnect();
    toast(t('mail:settings.disconnected'), { icon: 'lock' });
  };
  const decide = (v: boolean) => {
    setStats(v);
    writeStored('stats', v);
    toast(v ? t('stats.on') : t('stats.off'));
  };
  const size =
    usage == null
      ? null
      : usage > 1e6
        ? `${f.number(Math.round(usage / 1e5) / 10)} MB`
        : `${f.number(Math.round(usage / 1e3))} KB`;

  return (
    <>
      <Card title={t('stats.title')} tint={stats === null ? 'white' : undefined} gap={12}>
        <p data-text-style="body">{t('stats.text')}</p>
        {stats !== null && (
          <p data-text-style="body-sm" className="muted">
            {stats ? t('stats.stateOn') : t('stats.stateOff')}
          </p>
        )}
        <div className="row-wrap">
          <Button kind="ghost" onClick={() => decide(true)}>
            {t('stats.yes')}
          </Button>
          <Button kind="transparent" onClick={() => decide(false)}>
            {t('stats.no')}
          </Button>
        </div>
      </Card>
      <Card title={t('data.title')} gap={8}>
        <div>
          <InfoRow
            icon="list"
            title={t('data.log')}
            text={t('data.logText', { n: 42 })}
            right={
              <Button kind="ghost" to="/settings/privacy/log">
                {t('common:open')}
              </Button>
            }
          />
          <InfoRow
            icon="download"
            title={t('data.backup')}
            text={last ? t('data.backupText', { date: f.day(last) }) : t('data.backupNever')}
            right={
              <Button kind="ghost" onClick={() => setSearch({ backup: 'save' })}>
                {t('data.save')}
              </Button>
            }
          />
          <InfoRow
            icon="doc"
            title={t('data.place')}
            text={size ? t('data.placeText', { size }) : t('data.placeUnknown')}
            last
          />
        </div>
      </Card>
      {persisted === false && (
        <StatusLine
          tone="info"
          action={{
            label: t('data.persist'),
            onClick: () => {
              void persist();
            },
          }}
        >
          {t('data.notPersistent')}
        </StatusLine>
      )}
      <Card title={t('access.title')} gap={8}>
        <div>
          <InfoRow
            icon="mail"
            title={t('access.mail')}
            text={t('access.mailText', { mailbox: mailboxName(address) })}
            right={
              <Button
                kind="transparent"
                onClick={() => {
                  void revoke();
                }}
              >
                {t('access.revoke')}
              </Button>
            }
          />
          <InfoRow
            icon="doc"
            title={t('access.consent')}
            text={t('access.consentText', { date: f.day(new Date(Date.now() - 16 * 86_400_000)) })}
            right={
              <Button kind="transparent" to="/welcome">
                {t('access.revoke')}
              </Button>
            }
          />
          <InfoRow
            icon="download"
            title={t('access.export')}
            text={t('access.exportText')}
            right={
              <Button
                kind="ghost"
                onClick={() => {
                  downloadBlob(
                    new Blob(
                      [
                        JSON.stringify(
                          { email: 'v.dodonov@gmail.com', plan: 'pro', devices: 2 },
                          null,
                          2,
                        ),
                      ],
                      { type: 'application/json' },
                    ),
                    'callback-account.json',
                  );
                  toast(t('access.exported'), { icon: 'download' });
                }}
              >
                {t('access.exportBtn')}
              </Button>
            }
          />
          <InfoRow
            icon="trash"
            title={t('access.del')}
            text={t('access.delText')}
            right={
              <Button kind="negative" onClick={() => setSearch({ delete: true })}>
                {t('access.delBtn')}
              </Button>
            }
            last
          />
        </div>
      </Card>
      <BackupDialog
        open={Boolean(search.backup)}
        initial={search.backup ?? 'save'}
        key={search.backup}
        onClose={() => setSearch({ backup: undefined })}
      />
      <DeleteAllDialog
        open={Boolean(search.delete)}
        onClose={() => setSearch({ delete: undefined })}
      />
    </>
  );
}
