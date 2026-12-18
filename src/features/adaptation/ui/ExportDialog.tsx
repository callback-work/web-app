import { useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from '@tanstack/react-router';
import { Button, Modal, Segmented, Separator, StatusLine, toast } from '@/shared/ui';
import { useT } from '@/shared/i18n';
import { useFormat } from '@/shared/lib/intl';
import { demoStore } from '@/shared/lib/demo';
import { buildDocx, downloadBlob } from '@/shared/lib/docx';
import type { DocBlock } from '@/shared/lib/docx';
import { sheetOf, toDocBlocks } from '@/features/resumes/model/sheet';
import { useSheetLabels } from '@/features/resumes/model/sheetLabels';
import { copyText } from '@/features/events/model/calendar';
import { useAddApplication } from '@/features/tracker/model/useTracker';
import { useLinkVacancy } from '@/features/vacancies/model/useVacancies';
import type { Board, Resume, Vacancy } from '@/shared/model/types';
import { boardOf, useBoards } from '@/features/sources/model/sources';
import { countUse, saveSession } from '../model/store';
import type { Session } from '../model/store';
import { packageTexts, tellHint } from '../model/package';
import { ResumeDoc } from './ResumeDoc';

type Where = Board | 'site';

export function ExportDialog({
  open,
  onClose,
  v,
  r,
  s,
}: {
  open: boolean;
  onClose: () => void;
  v: Vacancy;
  r: Resume;
  s: Session;
}) {
  const { t } = useT('adaptation');
  const labels = useSheetLabels();
  const f = useFormat();
  const navigate = useNavigate();
  const add = useAddApplication();
  const link = useLinkVacancy();
  const on = useBoards();
  const boards: Where[] = [
    ...new Set<Where>([
      ...(boardOf(v.source) ? [v.source as Board] : []),
      ...on.filter((b) => b !== 'telegram'),
    ]),
  ].slice(0, 3);
  const places: Where[] = [...boards, 'site'];
  const [where, setWhere] = useState<Where>(places[0]);
  const [printing, setPrinting] = useState(false);
  const [pdfFailed, setPdfFailed] = useState(false);
  const texts = packageTexts(v, r, s, { t, list: f.list });
  const file = `${r.name.split(' ')[1] ?? 'resume'}_${v.company}`.replaceAll(/\s+/g, '_');

  const onPdf = () => {
    if (demoStore.get().screen === 'error') {
      setPdfFailed(true);
      return;
    }
    setPrinting(true);
    const done = () => {
      setPrinting(false);
      window.removeEventListener('afterprint', done);
    };
    window.addEventListener('afterprint', done);
    setTimeout(() => window.print(), 50);
  };
  const onDocx = () => {
    const blocks = toDocBlocks(sheetOf(texts.doc, labels));
    downloadBlob(buildDocx(blocks), `${file}.docx`);
    toast(t('exp.docxSaved'), { icon: 'download' });
  };
  const live = s.edits.filter((e) => e.state !== 'reverted');
  const fromAnswers = live.filter((e) => e.source === 'answer').length;
  const reverted = s.edits.length - live.length;
  const dropped = s.dropped?.length ?? 0;
  const onSheet = () => {
    const blocks: DocBlock[] = [
      { kind: 'title', text: t('exp.report.sheetTitle', { company: v.company }) },
      { kind: 'muted', text: `${v.title} · ${f.day(new Date())}` },
      ...live.flatMap((e, n): DocBlock[] => [
        { kind: 'heading', text: `${n + 1}. ${e.after}` },
        {
          kind: 'muted',
          text: e.before ? t('exp.report.was', { text: e.before }) : t('exp.report.new'),
        },
        { kind: 'text', text: t('exp.report.source', { note: e.sourceNote }) },
        { kind: 'bullet', text: tellHint(e, t) },
      ]),
    ];
    downloadBlob(buildDocx(blocks), `${file}_${t('exp.report.file')}.docx`);
    toast(t('exp.report.saved'), { icon: 'download' });
  };
  const onApplied = () => {
    add.mutate(
      {
        company: v.company,
        title: v.title,
        source: where,
        status: 'sent',
        sentAt: new Date().toISOString(),
        vacancyId: v.id,
      },
      {
        onSuccess: (a) => {
          if (demoStore.get().plan === 'free') {
            countUse();
          }
          saveSession({ ...s, exportedAt: new Date().toISOString() });
          link.mutate({ id: v.id, appId: a.id });
          toast(t('exp.done', { company: v.company }), { tone: 'success' });
          onClose();
          void navigate({ to: `/tracker/${a.id}` });
        },
      },
    );
  };

  return (
    <>
      <Modal
        open={open}
        onClose={onClose}
        title={t('exp.title')}
        sub={`${v.company} · ${v.title}`}
        width={520}
        footer={
          <>
            <Button kind="ghost" size="md" onClick={onClose}>
              {t('exp.later')}
            </Button>
            <Button size="md" icon="check" loading={add.isPending} onClick={onApplied}>
              {t('exp.applied')}
            </Button>
          </>
        }
      >
        {pdfFailed && (
          <StatusLine
            tone="error"
            action={{
              label: t('common:retry'),
              onClick: () => {
                setPdfFailed(false);
                onPdf();
              },
            }}
          >
            {t('exp.pdfFail')}
          </StatusLine>
        )}
        <div className="split split-even" style={{ gap: 12 }}>
          <Button kind="ghost" icon="download" onClick={onPdf}>
            {t('exp.pdf')}
          </Button>
          <Button kind="ghost" icon="download" onClick={onDocx}>
            {t('exp.docx')}
          </Button>
        </div>
        <Button
          kind="ghost"
          icon="copy"
          onClick={async () => {
            if (await copyText(`${texts.about}\n\n${texts.skills.join(', ')}`)) {
              toast(t('pkg.copied'), { icon: 'copy' });
            }
          }}
        >
          {where === 'site'
            ? t('exp.blocks')
            : t('exp.blocksFor', { site: t(`common:source.${where}`) })}
        </Button>
        <Separator />
        <div className="stack-8">
          <span data-text-style="label">{t('exp.report.title')}</span>
          <p data-text-style="body">
            {t('exp.report.edits', {
              count: live.length,
              src: fromAnswers
                ? fromAnswers === live.length
                  ? t('exp.report.src.answers')
                  : t('exp.report.src.both', {
                      resume: live.length - fromAnswers,
                      answers: fromAnswers,
                    })
                : t('exp.report.src.resume'),
            })}
            {reverted > 0 && ` ${t('exp.report.reverted', { count: reverted })}`}
            {dropped > 0 && ` ${t('exp.report.dropped', { count: dropped })}`}
          </p>
          {live.length > 0 && (
            <div className="row">
              <Button kind="transparent" icon="download" onClick={onSheet}>
                {t('exp.report.download')}
              </Button>
            </div>
          )}
        </div>
        <Separator />
        <div className="stack-8">
          <span data-text-style="label">{t('exp.where')}</span>
          <Segmented<Where>
            stretch
            label={t('exp.where')}
            value={where}
            onChange={(next) => setWhere(next)}
            items={places.map((p) => ({
              value: p,
              label: p === 'site' ? t('exp.site') : t(`common:source.${p}`),
            }))}
          />
        </div>
        <p data-text-style="body-sm" className="muted">
          {t('exp.note')}
        </p>
      </Modal>
      {printing &&
        createPortal(
          <div className="cb-print-root">
            <ResumeDoc r={r} edits={s.edits} />
          </div>,
          document.body,
        )}
    </>
  );
}
