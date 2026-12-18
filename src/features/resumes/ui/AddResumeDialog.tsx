import { useEffect, useRef, useState } from 'react';
import { useNavigate } from '@tanstack/react-router';
import {
  Button,
  Field,
  FileDrop,
  Modal,
  NavList,
  NavRow,
  StatusLine,
  TextAreaField,
} from '@/shared/ui';
import { useT } from '@/shared/i18n';
import { ApiError } from '@/shared/api/client';
import { useParseResume } from '../model/useResumes';
import { incomingResume, useIncomingResume } from '../model/incoming';
import type { ParseInput } from '../api/resumes.api';
import type { ParseProgress } from '../model/parse';
import { useConsentGate } from '@/features/onboarding/ui/useConsentGate';
import { NoModelLine } from '@/features/models/ui/NoModelLine';
import { useModelReady } from '@/features/models/model/store';

type View = 'pick' | 'text' | 'story' | 'link';

export function AddResumeDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useT('resumes');
  const navigate = useNavigate();
  const parse = useParseResume();
  const [view, setView] = useState<View>('pick');
  const [text, setText] = useState('');
  const [url, setUrl] = useState('');
  const ready = view === 'link' ? url.trim().length > 10 : text.trim().length >= 20;
  const [rejected, setRejected] = useState(false);
  const incoming = useIncomingResume();
  const [fromSite, setFromSite] = useState<string | null>(null);
  const [taken, setTaken] = useState<typeof incoming>(null);
  if (open && incoming && incoming !== taken) {
    setTaken(incoming);
    setView('text');
    setText(incoming.text);
    setFromSite(t(`common:source.${incoming.source}`));
  }
  useEffect(() => {
    if (open && incoming) {
      incomingResume.set(() => null);
    }
  }, [open, incoming]);
  const input = useRef<HTMLInputElement>(null);
  const err = rejected ? 'format' : parse.error instanceof ApiError ? parse.error.message : null;
  const { gate, dialog } = useConsentGate();
  const model = useModelReady();
  const [progress, setProgress] = useState<ParseProgress | null>(null);
  const [fromFile, setFromFile] = useState(false);
  const status =
    !progress || progress.step === 'read'
      ? t(fromFile ? 'addDialog.steps.readFile' : 'addDialog.steps.readText')
      : progress.step === 'experience' && progress.jobs > 0
        ? t('addDialog.steps.experienceN', { count: progress.jobs })
        : t(`addDialog.steps.${progress.step}`);
  const live = (
    <span key={status} className="cb-live" aria-hidden="true">
      {status}
    </span>
  );
  const code = parse.error instanceof ApiError ? parse.error.code : null;
  const readErr = ['scan', 'format', 'tooBig', 'notHh', 'broken'].includes(err ?? '');
  const run = (p: ParseInput) =>
    gate(() => {
      setProgress(null);
      setFromFile(p.kind === 'file');
      parse.mutate(
        { ...p, onProgress: setProgress },
        {
          onSuccess: (r) => {
            onClose();
            setView('pick');
            setText('');
            void navigate({ to: `/resumes/${r.id}`, search: { parsed: true } });
          },
        },
      );
    });
  const onFile = (f: File) => {
    setRejected(false);
    run({ kind: 'file', file: f });
  };

  return (
    <>
      <Modal
        open={open}
        onClose={() => {
          onClose();
          setView('pick');
          setRejected(false);
          setFromSite(null);
          parse.reset();
        }}
        title={t('addDialog.title')}
        width={560}
        footer={
          view === 'pick' ? undefined : (
            <>
              <Button kind="ghost" size="md" onClick={() => setView('pick')}>
                {t('addDialog.back')}
              </Button>
              <Button
                size="md"
                loading={parse.isPending}
                disabled={!ready}
                onClick={() =>
                  run(
                    view === 'link'
                      ? { kind: 'link', url: url.trim() }
                      : { kind: view === 'text' ? 'text' : 'story', text },
                  )
                }
              >
                {parse.isPending ? live : t('addDialog.parse')}
              </Button>
            </>
          )
        }
      >
        {err === 'scan' && (
          <StatusLine
            tone="error"
            action={{ label: t('addDialog.another'), onClick: () => input.current?.click() }}
          >
            {t('addDialog.scan')}
          </StatusLine>
        )}
        {err === 'format' && <StatusLine tone="error">{t('addDialog.format')}</StatusLine>}
        {err === 'tooBig' && <StatusLine tone="error">{t('addDialog.tooBig')}</StatusLine>}
        {err === 'notHh' && (
          <StatusLine tone="error" action={{ label: t('addDialog.ways.ext'), to: '/extension' }}>
            {t('addDialog.notHh')}
          </StatusLine>
        )}
        {err === 'broken' && <StatusLine tone="error">{t('addDialog.broken')}</StatusLine>}
        {(!model || code === 'nomodel') && <NoModelLine />}
        {code && !readErr && !['nomodel', 'network'].includes(code) && (
          <StatusLine
            tone="error"
            action={{
              label: t('common:retry'),
              onClick: () => parse.variables && run(parse.variables),
            }}
          >
            {t('addDialog.failed')}
          </StatusLine>
        )}
        {code === 'network' && (
          <StatusLine tone="warning" icon="wifi">
            {t('common:errors.network')}
          </StatusLine>
        )}
        {parse.isPending && <output className="cb-sr">{status}</output>}
        {view === 'pick' ? (
          <>
            <FileDrop
              accept=".pdf,.doc,.docx,.txt,application/pdf,text/plain"
              inputRef={input}
              loading={parse.isPending}
              title={t('addDialog.drop')}
              hint={t('addDialog.formats')}
              pickLabel={parse.isPending ? live : t('addDialog.pick')}
              onFile={onFile}
              onReject={() => {
                parse.reset();
                setRejected(true);
              }}
            />
            <NavList>
              <NavRow
                icon="edit"
                title={t('addDialog.ways.text')}
                sub={t('addDialog.ways.textSub')}
                onClick={() => setView('text')}
              />
              <NavRow
                icon="puzzle"
                title={t('addDialog.ways.ext')}
                sub={t('addDialog.ways.extSub')}
                to="/extension"
              />
              <NavRow
                icon="chat"
                title={t('addDialog.ways.story')}
                sub={t('addDialog.ways.storySub')}
                onClick={() => setView('story')}
                last
              />
            </NavList>
          </>
        ) : view === 'link' ? (
          <Field
            label={t('addDialog.linkLabel')}
            type="url"
            inputMode="url"
            placeholder="https://hh.ru/resume/…"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            hint={t('addDialog.linkHint')}
          />
        ) : (
          <>
            {fromSite && view === 'text' && (
              <StatusLine tone="info" icon="puzzle">
                {t('addDialog.fromExt', { site: fromSite })}
              </StatusLine>
            )}
            <TextAreaField
              label={view === 'text' ? t('addDialog.textLabel') : t('addDialog.storyLabel')}
              placeholder={view === 'story' ? t('addDialog.storyPh') : undefined}
              value={text}
              onChange={(next) => setText(next)}
              rows={10}
            />
          </>
        )}
      </Modal>
      {dialog}
    </>
  );
}
