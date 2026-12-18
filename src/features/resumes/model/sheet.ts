import type { DocBlock } from '@/shared/lib/docx';
import type { Resume } from '@/shared/model/types';

/**
 * One resume layout for the whole app: the preview, the adapted version, the country version, print and DOCX.
 * Built for applicant tracking systems: one column, plain text, standard sections in the usual order
 * (summary and skills on top, experience, projects, education, additional information),
 * the job title and company on their own lines with the dates beside them, bullets as a real list. No tables, icons or photos.
 */
export type SheetKind = 'name' | 'headline' | 'contacts' | 'lead' | 'section' | 'job' | 'company' | 'note' | 'bullet' | 'item' | 'text' | 'muted';
export interface SheetBlock {
  kind: SheetKind;
  text: string;
  /** The bold label of a lead paragraph («Summary:») or of an item in a list («Languages:»). */
  label?: string;
  /** Dates on the job line, the place on the company line. */
  right?: string;
  /** edit: a change Callback made (it opens its edit); todo: still to be filled in by the user. */
  mark?: 'edit' | 'todo';
  /** The edit a marked block belongs to. */
  id?: string;
}

export interface SheetLabels {
  summary: string; skills: string; experience: string; projects: string; education: string; additional: string;
  present: string; month: (iso: string) => string;
}
type MarkOf = (text: string) => Pick<SheetBlock, 'mark' | 'id'> | undefined;

/** The blocks of a resume in the standard order. `markOf` tells which lines are changes, by their text. */
export function sheetOf(r: Resume, l: SheetLabels, markOf?: MarkOf): SheetBlock[] {
  const m = (b: SheetBlock, key = b.text): SheetBlock => ({ ...b, ...markOf?.(key) });
  const jobs = r.experience.filter((x) => x.role.trim() || x.company.trim());
  const contacts = [r.city, r.phone, r.email, ...(r.links ?? []).map((x) => x.label)].filter(Boolean).join(' | ');
  const edu = r.educations?.filter((e) => e.place.trim()) ?? [];
  return [
    { kind: 'name', text: r.name },
    ...(r.role ? [{ kind: 'headline' as const, text: r.role }] : []),
    ...(contacts ? [{ kind: 'contacts' as const, text: contacts }] : []),
    ...(r.summary ? [m({ kind: 'lead', label: l.summary, text: r.summary })] : []),
    ...(r.skills.length ? [m({ kind: 'lead', label: l.skills, text: r.skills.join(' | ') }, r.skills.join(', '))] : []),
    ...(jobs.length ? [{ kind: 'section' as const, text: l.experience }] : []),
    ...jobs.flatMap((x): SheetBlock[] => [
      { kind: 'job', text: x.role, right: `${l.month(x.from)} – ${x.to ? l.month(x.to) : l.present}` },
      { kind: 'company', text: x.company, right: x.place },
      ...(x.about ? [{ kind: 'note' as const, text: x.about }] : []),
      ...x.bullets.filter((b) => b.trim()).map((b) => m({ kind: 'bullet', text: b })),
    ]),
    ...(r.projects?.length ? [{ kind: 'section' as const, text: l.projects }] : []),
    ...(r.projects ?? []).flatMap((p): SheetBlock[] => [
      { kind: 'job', text: p.role ? `${p.title} (${p.role})` : p.title, right: p.period },
      ...(p.place ? [{ kind: 'company' as const, text: '', right: p.place }] : []),
      ...(p.text ? [{ kind: 'text' as const, text: p.text }] : []),
      ...p.bullets.filter((b) => b.trim()).map((b): SheetBlock => ({ kind: 'bullet', text: b })),
    ]),
    ...(edu.length || r.education ? [{ kind: 'section' as const, text: l.education }] : []),
    ...(edu.length
      ? edu.flatMap((e): SheetBlock[] => [{ kind: 'job', text: e.place, right: e.year ? String(e.year) : undefined }, ...(e.field ? [{ kind: 'company' as const, text: e.field }] : [])])
      : r.education ? [{ kind: 'text' as const, text: r.education }] : []),
    ...(r.extra?.length ? [{ kind: 'section' as const, text: l.additional }, ...r.extra.map((x): SheetBlock => ({ kind: 'item', label: x.label, text: x.text }))] : []),
  ];
}

const line = (b: SheetBlock) => (b.label ? `${b.label}: ${b.text}` : b.text);

/** The same blocks as DOCX paragraphs: the job line keeps its dates, separated the way parsers read them. */
export function toDocBlocks(blocks: SheetBlock[]): DocBlock[] {
  return blocks.map((b): DocBlock => {
    if (b.kind === 'name') return { kind: 'title', text: b.text };
    if (b.kind === 'section') return { kind: 'heading', text: b.text.toUpperCase() };
    if (b.kind === 'job') return { kind: 'text', text: b.right ? `${b.text} | ${b.right}` : b.text };
    if (b.kind === 'company') return { kind: 'muted', text: [b.text, b.right].filter(Boolean).join(' | ') };
    if (b.kind === 'contacts' || b.kind === 'note' || b.kind === 'muted') return { kind: 'muted', text: b.text };
    if (b.kind === 'bullet' || b.kind === 'item') return { kind: 'bullet', text: line(b) };
    if (b.kind === 'lead') return { kind: 'text', text: `${b.label!.toUpperCase()}: ${b.text}` };
    return { kind: 'text', text: b.text };
  });
}

/** Plain text of the sheet, for copying into a form on a job site. */
export const sheetText = (blocks: SheetBlock[]) =>
  blocks.map((b) => (b.kind === 'bullet' || b.kind === 'item' ? `• ${line(b)}` : b.kind === 'section' ? `\n${b.text.toUpperCase()}` : b.kind === 'lead' ? `${b.label!.toUpperCase()}: ${b.text}` : b.right ? [b.text, b.right].filter(Boolean).join(' | ') : b.text)).join('\n').trim();
