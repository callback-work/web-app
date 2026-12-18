import { useState } from 'react';
import {
  Button,
  ComboField,
  DateInput,
  Field,
  Modal,
  SelectField,
  StatusLine,
  toast,
} from '@/shared/ui';
import { useT } from '@/shared/i18n';
import type { AppStatus, Source } from '@/shared/model/types';
import { useAddApplication } from '../model/useTracker';
import { useSuggest } from '@/features/vacancies/model/suggest';
import { BOARDS, useSourceOptions } from '@/features/sources/model/sources';

const today = () => new Date().toISOString().slice(0, 10);

export function AddApplicationDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useT('tracker');
  const add = useAddApplication();
  const [company, setCompany] = useState('');
  const suggest = useSuggest();
  const [title, setTitle] = useState('');
  const [link, setLink] = useState('');
  const sources = useSourceOptions();
  const [source, setSource] = useState<Source>(sources[0]);
  const [status, setStatus] = useState<AppStatus>('sent');
  const [date, setDate] = useState(today());
  const [tried, setTried] = useState(false);
  const found = /hh\.ru\/vacancy\/\d+/.test(link);

  const onLink = (v: string) => {
    setLink(v);
    if (/hh\.ru\/vacancy\/\d+/.test(v) && !company && !title) {
      setCompany('Облачные системы');
      setTitle('Junior Data Analyst');
      setSource('hh');
    }
    const board = BOARDS.find((b) => v.includes(b.site));
    if (board) {
      setSource(board.id);
    }
  };
  const reset = () => {
    setCompany('');
    setTitle('');
    setLink('');
    setStatus('sent');
    setDate(today());
    setTried(false);
  };
  const onSubmit = () => {
    setTried(true);
    if (!company.trim() || !title.trim()) {
      return;
    }
    add.mutate(
      { company, title, link, source, status, sentAt: new Date(date || today()).toISOString() },
      {
        onSuccess: () => {
          toast(t('toast.added'), { tone: 'success' });
          reset();
          onClose();
        },
      },
    );
  };
  const missing = tried && (!company.trim() || !title.trim());

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('addSheet.title')}
      width={560}
      footer={
        <>
          <Button kind="ghost" size="md" onClick={onClose}>
            {t('common:cancel')}
          </Button>
          <Button size="md" icon="plus" onClick={onSubmit} loading={add.isPending}>
            {t('addSheet.submit')}
          </Button>
        </>
      }
    >
      <form
        className="cb-form"
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit();
        }}
        noValidate
      >
        <Field
          label={t('addSheet.link')}
          value={link}
          onChange={(e) => onLink(e.target.value)}
          placeholder="hh.ru/vacancy/…"
          inputMode="url"
          autoComplete="url"
          hint={found ? t('addSheet.linkFound') : t('addSheet.linkHint')}
        />
        <div className="split split-even">
          <ComboField
            label={t('addSheet.company')}
            value={company}
            onChange={(next) => setCompany(next)}
            options={suggest.companies}
            autoComplete="off"
            error={tried && !company.trim() ? t('addSheet.required') : undefined}
          />
          <ComboField
            label={t('addSheet.position')}
            value={title}
            onChange={(next) => setTitle(next)}
            options={suggest.titlesAt(company)}
            error={tried && !title.trim() ? t('addSheet.required') : undefined}
          />
        </div>
        <div className="split split-even">
          <SelectField<Source>
            label={t('addSheet.source')}
            value={source}
            onChange={(next) => setSource(next)}
            options={[...new Set([...sources, source])].map((s) => ({
              value: s,
              label: t(`common:source.${s}`),
            }))}
          />
          <SelectField<AppStatus>
            label={t('addSheet.status')}
            value={status}
            onChange={(next) => setStatus(next)}
            options={(['sent', 'viewed', 'test_task', 'invited'] as const).map((s) => ({
              value: s,
              label: t(`common:stage.${s}`),
            }))}
          />
        </div>
        <DateInput
          label={t('addSheet.date')}
          value={date}
          onChange={(next) => setDate(next)}
          max={today()}
          hint={t('addSheet.dateHint')}
        />
        {missing && <StatusLine tone="error">{t('addSheet.required')}</StatusLine>}
        <button type="submit" hidden />
      </form>
    </Modal>
  );
}
