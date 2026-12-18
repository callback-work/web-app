import type { ReactNode } from 'react';
import { ButtonBase } from '@/shared/ui';
import { useT } from '@/shared/i18n';
import { useFormat } from '@/shared/lib/intl';
import type { SheetBlock, SheetLabels } from '../model/sheet';

export function useSheetLabels(): SheetLabels {
  const { t } = useT('resumes');
  const f = useFormat();
  const fmt = new Intl.DateTimeFormat(f.locale, { month: 'short', year: 'numeric' });
  return {
    summary: t('sheet.summary'),
    skills: t('sheet.skills'),
    experience: t('sheet.experience'),
    projects: t('sheet.projects'),
    education: t('sheet.education'),
    additional: t('sheet.additional'),
    present: t('sheet.present'),
    month: (iso) => fmt.format(new Date(iso)).replace(/\s?г\.$/, ''),
  };
}

export function ResumeSheet({
  blocks,
  paper = 'a4',
  lang,
  current,
  onPick,
}: {
  blocks: SheetBlock[];
  paper?: 'a4' | 'letter';
  lang?: string;
  current?: string;
  onPick?: (id: string) => void;
}) {
  const text = (b: SheetBlock): ReactNode => {
    if (b.mark === 'todo') {
      return <mark className="cb-hl">{b.text}</mark>;
    }
    if (b.mark === 'edit' && b.id && onPick) {
      return (
        <ButtonBase
          type="button"
          className="cb-mark"
          data-current={b.id === current || undefined}
          onClick={() => onPick(b.id!)}
        >
          {b.text}
        </ButtonBase>
      );
    }
    if (b.mark === 'edit') {
      return <span className="cb-mark-static">{b.text}</span>;
    }
    return b.text;
  };
  const out: ReactNode[] = [];
  for (let i = 0; i < blocks.length; i++) {
    const b = blocks[i];
    if (b.kind === 'bullet' || b.kind === 'item') {
      const items: SheetBlock[] = [];
      while (blocks[i]?.kind === b.kind) {
        items.push(blocks[i++]);
      }
      i--;
      out.push(
        <ul key={i} data-text-style="body-sm" className="prose-list cb-cv-list">
          {items.map((x, k) => (
            <li key={k}>
              {x.label && <span data-text-style="label">{x.label}: </span>}
              {text(x)}
            </li>
          ))}
        </ul>,
      );
      continue;
    }
    const k = `${i}`;
    if (b.kind === 'name') {
      out.push(
        <h1 key={k} data-text-style="heading-sm" className="cb-cv-name">
          {text(b)}
        </h1>,
      );
    } else if (b.kind === 'headline') {
      out.push(
        <p key={k} data-text-style="label-lg">
          {text(b)}
        </p>,
      );
    } else if (b.kind === 'contacts') {
      out.push(
        <p key={k} data-text-style="body-sm" className="muted">
          {text(b)}
        </p>,
      );
    } else if (b.kind === 'lead') {
      out.push(
        <div key={k} className="cb-cv-lead">
          <span data-text-style="label-sm" className="muted cb-cv-label">
            {b.label}
          </span>
          <p data-text-style="body-sm">{text(b)}</p>
        </div>,
      );
    } else if (b.kind === 'section') {
      out.push(
        <h2 key={k} data-text-style="label-sm" className="muted cb-cv-h">
          {text(b)}
        </h2>,
      );
    } else if (b.kind === 'job') {
      out.push(
        <div key={k} className="cb-cv-job">
          <h3 data-text-style="label">{text(b)}</h3>
          {b.right && (
            <span data-text-style="body-sm" className="muted">
              {b.right}
            </span>
          )}
        </div>,
      );
    } else if (b.kind === 'company') {
      out.push(
        <div key={k} data-text-style="body-sm" className="muted cb-cv-company">
          <span>{text(b)}</span>
          {b.right && <span>{b.right}</span>}
        </div>,
      );
    } else if (b.kind === 'note') {
      out.push(
        <p key={k} data-text-style="body-sm" className="muted">
          {text(b)}
        </p>,
      );
    } else {
      out.push(
        <p key={k} data-text-style="body-sm" className={b.kind === 'muted' ? 'muted' : undefined}>
          {text(b)}
        </p>,
      );
    }
  }
  return (
    <article className="cb-cv" data-paper={paper} lang={lang}>
      {out}
    </article>
  );
}
