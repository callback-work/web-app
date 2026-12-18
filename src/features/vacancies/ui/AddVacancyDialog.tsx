import { useEffect, useEffectEvent, useState } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { Button, Modal, StatusLine, TextAreaField } from '@/shared/ui';
import { useT } from '@/shared/i18n';
import { ApiError } from '@/shared/api/client';
import { useAddVacancy } from '../model/useVacancies';

export function AddVacancyDialog({
  open,
  onClose,
  initial,
}: {
  open: boolean;
  onClose: () => void;
  initial?: string;
}) {
  const { t } = useT('vacancies');
  const navigate = useNavigate();
  const add = useAddVacancy();
  const [value, setValue] = useState(initial ?? '');
  const [pasteFailed, setPasteFailed] = useState(false);
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setValue(initial ?? '');
      setPasteFailed(false);
    }
  }
  const resetAdd = useEffectEvent(() => add.reset());
  useEffect(() => {
    if (open) {
      resetAdd();
    }
  }, [open]);

  const err = add.error instanceof ApiError ? add.error.message : add.error ? 'generic' : null;
  const dupId = (add.error as { id?: string } | null)?.id;
  const onSubmit = () => {
    if (!value.trim()) {
      return;
    }
    add.mutate(value, {
      onSuccess: (v) => {
        onClose();
        void navigate({ to: `/vacancies/${v.id}` });
      },
    });
  };
  const onPaste = async () => {
    try {
      setValue(await navigator.clipboard.readText());
    } catch {
      setPasteFailed(true);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('addPop.title')}
      width={480}
      footer={
        err === 'noText' ? (
          <>
            <Button kind="ghost" size="md" icon="puzzle" to="/extension" onClick={onClose}>
              {t('addPop.viaExtension')}
            </Button>
            <Button
              size="md"
              onClick={() => {
                setValue('');
                add.reset();
              }}
            >
              {t('addPop.pasteText')}
            </Button>
          </>
        ) : (
          <>
            <Button kind="ghost" size="md" icon="copy" onClick={onPaste}>
              {t('addPop.paste')}
            </Button>
            <Button size="md" onClick={onSubmit} loading={add.isPending} disabled={!value.trim()}>
              {add.isPending ? t('addPop.parsing') : t('addPop.parse')}
            </Button>
          </>
        )
      }
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit();
        }}
        className="stack"
      >
        <TextAreaField
          label={t('addPop.label')}
          value={value}
          onChange={(v) => {
            setValue(v);
            if (add.isError) {
              add.reset();
            }
          }}
          rows={value.length > 120 ? 6 : 2}
          hint={err === 'noText' || err === 'notVacancy' ? undefined : t('addPop.hint')}
          error={
            err === 'noText'
              ? t('addPop.noText')
              : err === 'notVacancy'
                ? t('addPop.notVacancy')
                : undefined
          }
        />
        {pasteFailed && <StatusLine tone="neutral">{t('addPop.pasteFailed')}</StatusLine>}
        {err === 'duplicate' && dupId && (
          <StatusLine
            tone="info"
            icon="check"
            action={{ label: t('addPop.open'), to: `/vacancies/${dupId}` }}
          >
            {t('addPop.duplicate')}
          </StatusLine>
        )}
        {err === 'network' && (
          <StatusLine tone="warning" icon="wifi">
            {t('common:errors.network')}
          </StatusLine>
        )}
        {err === 'server' && <StatusLine tone="error">{t('common:errors.generic')}</StatusLine>}
      </form>
    </Modal>
  );
}
